import { expect, test, type Page } from '@playwright/test';
import { required } from '../src/lib/invariant';
import { parse } from '../src/lib/engine/mathematics/expression';
import { geometryItem } from '../src/lib/workspace/geometry';
import { demoProject, type WorkspaceItem } from '../src/lib/workspace/project';
import { savedWorkspace } from './workspace-fixture';

const results = (page: Page) => page.getByLabel('Reference results');
const sidebar = (page: Page) => page.getByRole('region', { name: 'Mathematical Progression' });
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search references' });

async function load(page: Page, items: WorkspaceItem[] = []) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript((items) => {
    if (localStorage.getItem('axiom.workspace.v1')) return;
    localStorage.setItem(
      'axiom.workspace.v1',
      JSON.stringify({
        version: 1,
        name: 'Foundations',
        items,
        links: [],
        clips: [],
      }),
    );
  }, items);
  await page.goto('/');
}

async function reference(page: Page, title: string) {
  await search(page).fill(title);
  await results(page).getByRole('button', { name: title, exact: true }).click();
}

test('browses the progression and complete reference index with narrow category overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 940, height: 780 });
  await load(page);
  const progression = sidebar(page);
  await progression.getByRole('button', { name: /Number foundations/ }).press('Enter');
  await expect(progression.getByRole('button', { name: /What is a number/ })).toHaveCount(0);
  await progression.getByRole('button', { name: /Number foundations/ }).press('Enter');
  await expect(progression.getByRole('button', { name: /1\.5 Even and odd numbers/ })).toBeVisible();
  await expect(progression.getByRole('button', { name: /1\.6 Recap/ })).toBeVisible();
  await progression.getByRole('button', { name: /Number systems and properties/ }).press('Enter');
  await expect(
    progression.getByRole('button', { name: /3\.1 Natural numbers and integers/ }),
  ).toBeVisible();
  await page.keyboard.press('Control+k');
  await expect(search(page)).toBeFocused();
  await search(page).fill('x² = −1');
  await expect(results(page).getByRole('button', { name: 'Number types overview' })).toBeVisible();
  await page.getByRole('button', { name: 'More reference categories' }).click();
  await page
    .getByRole('toolbar', { name: 'More reference categories' })
    .getByRole('button', { name: 'Geometry', exact: true })
    .click();
  await expect(results(page)).toContainText('No matching references');
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(search(page)).toBeFocused();
  await expect(results(page).getByRole('button', { name: 'Triangle classifications' })).toBeVisible();
  await page.getByRole('button', { name: /^Objects / }).click();
  await expect(page.getByText('Add an object to start.')).toBeVisible();
});

test('validates real number line controls and outcomes with reset and keyboard navigation', async ({
  page,
}) => {
  await load(page);
  await reference(page, 'Zero and succession');
  const theory = page.getByRole('tab', { name: 'Theory', exact: true });
  await theory.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Demonstration' })).toBeFocused();
  await page.getByRole('button', { name: 'Add an object' }).click();
  await expect(page.getByText('1 = I', { exact: false })).toBeVisible();
  await page.getByRole('tab', { name: 'Experiment' }).click();
  const objectives = page.locator('.experiment-objectives');
  const active = objectives.locator('[aria-current="step"]');
  const origin = page.getByRole('button', { name: 'Set position to zero' });
  const plus = page.getByRole('button', { name: 'Move by plus one' });
  const minus = page.getByRole('button', { name: 'Move by minus one' });
  await expect(origin).toHaveAttribute('data-guided', 'true');
  await plus.click();
  await expect(active).toContainText('origin control');
  await origin.click();
  await expect(plus).toHaveAttribute('data-guided', 'true');
  await plus.click();
  await expect(active).toContainText('Construct three');
  await page.getByRole('tab', { name: /Canvas 1/ }).click();
  await page.getByRole('tab', { name: 'Zero and succession' }).click();
  await expect(page.getByRole('tab', { name: 'Experiment' })).toHaveAttribute('aria-selected', 'true');
  await expect(active).toContainText('Construct three');
  await page.getByRole('slider', { name: 'Drag position marker' }).press('ArrowRight');
  await page.getByRole('slider', { name: 'Drag position marker' }).press('ArrowRight');
  await expect(active).toContainText('Return to zero');
  await origin.click();
  await minus.click();
  await expect(page.getByText('Experiment complete.')).toBeVisible();
  const saved = required((await savedWorkspace(page)).referenceCanvases?.[0], 'Missing example canvas');
  expect(saved.project.items[0]).toMatchObject({ spec: { parameters: { position: -1 } } });
  await page.getByRole('button', { name: 'Reset experiment' }).click();
  await expect(active).toContainText('origin control');
  await expect(page.getByRole('slider', { name: 'Drag position marker' })).toHaveValue('0');
});

test('prefers the selected compatible object, asks for a target when ambiguous, and deduplicates reference tabs', async ({
  page,
}) => {
  const graph = required(
    demoProject().items.find((item) => item.id === 'graph'),
    'Missing graph',
  );
  const quadratic = required(
    demoProject().items.find((item) => item.id === 'quadratic'),
    'Missing function',
  );
  const first = geometryItem('triangle', 'triangle-1', { x: 0, y: 0 });
  const second = {
    ...geometryItem('triangle', 'triangle-2', { x: 750, y: 0 }),
    name: 'Second triangle',
  };
  await load(page, [graph, quadratic, first, second]);
  await reference(page, 'Triangle classifications');
  await page
    .getByRole('dialog', { name: 'Open Triangle classifications' })
    .getByRole('button', { name: 'Second triangle' })
    .click();
  await expect(page.getByRole('tab', { name: /Canvas 1/ })).toHaveAttribute('aria-selected', 'true');
  const attached = required((await savedWorkspace(page)).items.at(-1), 'Missing linked reference');
  expect(attached).toMatchObject({ kind: 'reference', parentId: second.id });
  await expect(page.locator('.linked-reference-line line')).toHaveCount(1);
  await reference(page, 'Triangle classifications');
  expect((await savedWorkspace(page)).items.filter((item) => item.kind === 'reference')).toHaveLength(1);

  await reference(page, 'Number types overview');
  const main = page.getByRole('tab', { name: /Canvas 1/ });
  const overview = page.getByRole('tab', { name: 'Number types overview', exact: true });
  await expect(overview).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('table', { name: 'Number systems' })).toBeVisible();
  await expect(page.getByTestId('object-graph')).toHaveCount(0);
  await overview.press('ArrowLeft');
  await expect(main).toBeFocused();
  await expect(page.getByTestId('object-graph')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Triangle classifications' })).toBeVisible();
  await reference(page, 'Number types overview');
  await expect(overview).toHaveCount(1);
  await page.getByRole('button', { name: 'Save workspace' }).click();
  await page.reload();
  await expect(overview).toHaveAttribute('aria-selected', 'true');
  await overview.press('Delete');
  await expect(main).toBeFocused();
  await expect(page.getByTestId('object-graph')).toBeVisible();
});

test('drags a continuous marker and keeps a bound number line synchronized with timeline playback', async ({
  page,
}) => {
  const numberLine: WorkspaceItem = {
    id: 'line',
    name: 'Number line',
    kind: 'spatial',
    position: { x: 0, y: 0 },
    spec: { kind: 'number-line', parameters: { minimum: -2, maximum: 2, subdivisions: 4 } },
    dimensions: { width: 350, height: 230 },
  };
  const source: WorkspaceItem = {
    id: 'position',
    name: 'Position expression',
    kind: 'expression',
    position: { x: 400, y: 0 },
    expressions: [parse('-1', 'position')],
  };
  await load(page, [numberLine, source]);
  const tile = page.getByTestId('object-line');
  const mode = tile.getByRole('toolbar', { name: 'Number line mode' });
  await mode.getByRole('button', { name: 'Discrete' }).click();
  await expect(mode.getByRole('button', { name: 'Discrete' })).toHaveAttribute('aria-pressed', 'true');
  await mode.getByRole('button', { name: 'Continuous' }).click();
  const marker = tile.getByRole('slider', { name: 'Drag position marker' });
  const bounds = required(await marker.boundingBox(), 'Position marker is missing');
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(bounds.x + bounds.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.66, y, { steps: 8 });
  await page.mouse.up();
  const persisted = required((await savedWorkspace(page)).items[0], 'Number line is missing');
  expect(persisted.kind).toBe('spatial');
  if (persisted.kind !== 'spatial') return;
  const position = required(persisted.spec.parameters.position, 'Position was not committed');
  expect(position).toBeGreaterThan(0.1);
  expect(position).toBeLessThan(0.9);

  await page.getByLabel('Bound expression').selectOption('position');
  await expect(tile.locator('[data-scene-id="position-value"]')).toHaveText('-1');
  await page.locator('.objects-section').getByRole('button', { name: 'Position expression' }).click();
  const edit = page.getByRole('textbox', { name: 'Expression', exact: true });
  await edit.fill('3/2');
  await edit.press('Enter');
  await page.getByRole('button', { name: 'Go to start', exact: true }).click();
  await expect(tile.locator('[data-scene-id="position-value"]')).toHaveText('-1');
  await page.getByRole('button', { name: 'Go to end', exact: true }).click();
  await expect(tile.locator('[data-scene-id="position-value"]')).toHaveText('1.5');
});

test('accepts a near-midpoint drag in the Number types overview experiment', async ({ page }) => {
  await load(page);
  await reference(page, 'Number types overview');
  await page.getByRole('tab', { name: 'Experiment', exact: true }).click();
  await page.getByRole('button', { name: 'Set position to zero' }).click();
  await page.getByRole('button', { name: 'Move by minus one' }).click();
  await page.getByRole('button', { name: 'Continuous', exact: true }).click();

  const marker = page.getByRole('slider', { name: 'Drag position marker' });
  await marker.fill('0.3');
  await expect(page.locator('.experiment-objectives [aria-current="step"]')).toContainText(
    'about halfway',
  );

  const bounds = required(await marker.boundingBox(), 'Position marker is missing');
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(bounds.x + bounds.width * 0.53, y);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.55, y, { steps: 8 });
  await page.mouse.up();

  await expect(page.getByText('Experiment complete.')).toBeVisible();
  const position = Number(await marker.inputValue());
  expect(position).toBeGreaterThan(0.5);
  expect(position).toBeLessThanOrEqual(0.6);
});
