import { savedWorkspace } from './workspace-fixture';
import { required } from '../src/lib/invariant';
import { expect, test, type Page } from '@playwright/test';
import { parse } from '../src/lib/engine/mathematics/expression';
import type { ExpressionItem, Project, SpatialItem } from '../src/lib/workspace/project';

function expression(id: string, source: string, x: number, y: number): ExpressionItem {
  return { id, name: id, kind: 'expression', position: { x, y }, expressions: [parse(source, id)] };
}

function blocks(id: string, x: number, y: number): SpatialItem {
  return { id, name: id, kind: 'spatial', position: { x, y }, spec: { kind: 'blocks', parameters: {} } };
}

function node(page: Page, id: string) {
  return page.locator('.svelte-flow__node[data-id="' + id + '"]');
}

async function open(page: Page, items: Project['items']) {
  await page.addInitScript((items) => {
    if (!localStorage.getItem('axiom.workspace.v1')) {
      localStorage.setItem(
        'axiom.workspace.v1',
        JSON.stringify({ version: 1, name: 'Signals', items, links: [], clips: [] }),
      );
    }
  }, items);
  await page.goto('/');
  await expect(page.locator('.svelte-flow__node')).toHaveCount(items.length);
  await expect(node(page, required(items[0], 'Expected items[0]').id)).toBeInViewport();
}

async function connect(page: Page, source: string, selector: string, target: string) {
  const output = node(page, source).locator(selector);
  const input = node(page, target).locator('[data-state="available"]');
  await expect(input).toBeVisible();
  await output.dragTo(input);
}

async function edit(page: Page, id: string, source: string) {
  await page.getByRole('button', { name: id, exact: true }).click();
  const editor = page.getByRole('textbox', { name: 'Expression', exact: true });
  await editor.fill(source);
  await editor.press('Enter');
}

test('connects named sources and both arithmetic outputs, then edits, removes and restores live inputs', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, [
    expression('Source X', 'x=3', 0, 0),
    expression('Source Y', 'y=4', 0, 191),
    expression('Source Z', 'z=3', 0, 382),
    expression('Sum', '2x+y', 395, 155),
    blocks('Structure', 825, 90),
    blocks('Quantity', 825, 385),
  ]);

  const main = '[data-handleid="branch:main"]';
  await connect(page, 'Source X', main, 'Sum');
  await connect(page, 'Source Y', '[data-handleid="structure"]', 'Sum');
  await expect(page.getByTestId('object-Sum').getByText('Value 10')).toBeVisible();
  const inputs = (await savedWorkspace(page)).links.filter((link) => link.target === 'Sum');

  await connect(page, 'Sum', '[data-handleid="structure"]', 'Structure');
  await connect(page, 'Sum', main, 'Quantity');
  await expect(
    page.getByTestId('object-Structure').locator('[data-scene-id*=":total:value:notation:"] text'),
  ).toHaveText('10');
  await expect(
    page
      .getByTestId('object-Structure')
      .locator('[data-scene-id*=":caption:expression:notation:"] text')
      .filter({ hasText: /^x$/ }),
  ).toBeVisible();
  await expect(page.getByTestId('object-Quantity').locator('svg rect.geometry')).toHaveCount(10);

  await edit(page, 'Sum', '2x+z');
  await expect(node(page, 'Sum').locator('[data-state="unused"]')).toHaveAttribute(
    'title',
    'Variable y is not used in this expression.',
  );
  await expect(page.getByLabel('Variable bindings').getByText('missing', { exact: true })).toBeVisible();
  await expect(page.getByTestId('object-Quantity').getByText('Awaiting value for z')).toBeVisible();

  const fallback = page.getByRole('textbox', { name: 'Manual value for z' });
  await fallback.fill('8');
  await fallback.press('Enter');
  await expect(page.getByTestId('object-Quantity').locator('svg rect.geometry')).toHaveCount(14);
  await connect(page, 'Source Z', main, 'Sum');
  await expect(page.getByTestId('object-Quantity').locator('svg rect.geometry')).toHaveCount(9);
  expect((await savedWorkspace(page)).links.filter((link) => link.target === 'Sum').slice(0, 2)).toEqual(
    inputs,
  );

  await edit(page, 'Source Z', 'z=');
  await expect(page.getByTestId('object-Quantity').getByText('Invalid source expression')).toBeVisible();
  await edit(page, 'Source Z', 'z=5');
  await expect(page.getByTestId('object-Quantity').locator('svg rect.geometry')).toHaveCount(11);

  await page.getByRole('button', { name: 'Sum', exact: true }).click();
  await page
    .getByRole('button', { name: 'Disconnect signal · Variable y is not used in this expression.' })
    .click();
  expect(
    (await savedWorkspace(page)).links.some(
      (link) => link.id === required(inputs[1], 'Expected inputs[1]').id,
    ),
  ).toBe(false);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect(
    (await savedWorkspace(page)).links.find(
      (link) => link.id === required(inputs[1], 'Expected inputs[1]').id,
    ),
  ).toEqual(inputs[1]);

  await page.getByRole('button', { name: 'Source Y', exact: true }).click();
  await page.getByRole('button', { name: 'Delete selected objects' }).click();
  expect(
    (await savedWorkspace(page)).links
      .filter((link) => link.target === 'Sum')
      .map((link) => link.source),
  ).toEqual(['Source X', 'Source Z']);
  await expect(node(page, 'Sum').locator('[data-state="available"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();

  await page.getByRole('button', { name: 'Quantity', exact: true }).click();
  const resize = page.getByRole('button', { name: 'Resize Quantity Tile' });
  const prior = await page.getByTestId('object-Quantity').boundingBox();
  await resize.focus();
  await resize.press('ArrowRight');
  expect(
    (await savedWorkspace(page)).items.find((item) => item.id === 'Quantity')?.dimensions?.width,
  ).toBeGreaterThan(318);
  await expect
    .poll(
      async () =>
        required(
          await page.getByTestId('object-Quantity').boundingBox(),
          "Expected await page.getByTestId('object-Quantity').boundingBox()",
        ).width,
    )
    .toBeGreaterThan(required(prior, 'Expected prior').width);
  await resize.hover();
  const corner = required(await resize.boundingBox(), 'Expected await resize.boundingBox()');
  await page.mouse.down();
  await page.mouse.move(corner.x + 36, corner.y + 25, { steps: 6 });
  await page.mouse.up();
  const dimensions = (await savedWorkspace(page)).items.find(
    (item) => item.id === 'Quantity',
  )?.dimensions;

  await page.getByRole('button', { name: 'Save workspace' }).click();
  await page.reload();
  await expect(node(page, 'Sum').locator('[data-state="unused"]')).toBeVisible();
  await expect(page.getByTestId('object-Quantity').locator('svg rect.geometry')).toHaveCount(11);
  expect((await savedWorkspace(page)).items.find((item) => item.id === 'Quantity')?.dimensions).toEqual(
    dimensions,
  );
  expect(errors).toEqual([]);
});

test('expands structural ports, keeps a missing component wired and reactivates it on rewind', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, [
    { ...expression('Expression', '2x+3x', 0, 40), manualBindings: { x: '1' } },
    blocks('Component', 470, 40),
    blocks('Structure', 470, 290),
  ]);
  const tile = page.getByTestId('object-Expression');
  await tile.getByRole('button', { name: 'Expand structural outputs' }).click();
  const component = node(page, 'Expression').locator(
    '.svelte-flow__handle[title^="Connect component 3x"]',
  );
  // Scroll to the component's row while keeping the collective connector fixed.
  await node(page, 'Expression')
    .locator('.signal-rail.right .signal-scroll')
    .evaluate((element) => {
      element.scrollTop = 60;
    });
  await connect(page, 'Expression', '.svelte-flow__handle[title^="Connect component 3x"]', 'Component');
  await connect(page, 'Expression', '[data-handleid="structure"]', 'Structure');
  await expect(
    page.getByTestId('object-Component').locator('[data-scene-id*=":total:value:notation:"] text'),
  ).toHaveText('3');
  await tile.getByRole('button', { name: 'Collapse structural outputs' }).click();
  await expect(component).toBeVisible();
  const componentLink = (await savedWorkspace(page)).links.find((link) => link.target === 'Component');

  await page.getByLabel('Operation', { exact: true }).selectOption('simplify');
  await page.getByRole('button', { name: 'Apply transformation', exact: true }).click();
  await expect(
    node(page, 'Expression').locator('.svelte-flow__handle[title="Component unavailable"]'),
  ).toBeVisible();
  await expect(page.getByTestId('object-Component').getByText('Component unavailable')).toBeVisible();
  await expect(
    page.getByTestId('object-Structure').locator('[data-scene-id*=":total:value:notation:"] text'),
  ).toHaveText('5');
  expect((await savedWorkspace(page)).links.find((link) => link.target === 'Component')).toEqual(
    componentLink,
  );

  await page.getByRole('button', { name: 'Go to start', exact: true }).click();
  await expect(
    page.getByTestId('object-Component').locator('[data-scene-id*=":total:value:notation:"] text'),
  ).toHaveText('3');
  await page.getByRole('button', { name: 'Go to end', exact: true }).click();
  await expect(page.getByTestId('object-Component').getByText('Component unavailable')).toBeVisible();
  await page
    .locator('.objects-section')
    .getByRole('button', { name: 'Expression', exact: true })
    .click();
  await tile.getByRole('button', { name: 'Previous solution step' }).click();
  await expect(component).toBeVisible();
  await expect(
    page.getByTestId('object-Component').locator('[data-scene-id*=":total:value:notation:"] text'),
  ).toHaveText('3');
  await page.getByRole('button', { name: 'Save workspace' }).click();
  await page.reload();
  await expect(
    page.getByTestId('object-Component').locator('[data-scene-id*=":total:value:notation:"] text'),
  ).toHaveText('3');

  await page.getByRole('button', { name: 'Workspace files' }).click();
  await page.getByRole('button', { name: 'Duplicate workspace' }).click();
  await expect(page.getByRole('textbox', { name: 'Workspace name' })).toHaveValue('Signals copy');
  expect((await savedWorkspace(page)).links.find((link) => link.target === 'Component')).toEqual(
    componentLink,
  );
  await expect(
    page.getByTestId('object-Component').locator('[data-scene-id*=":total:value:notation:"] text'),
  ).toHaveText('3');
});

test('plots only defined values after exact decimal cancellation and recovers when the expression changes', async ({
  page,
}) => {
  const formula = expression('Formula', 'y=((0.1+0.2-0.3)/(0.1+0.2-0.3))*x', 0, 0);
  const graph: SpatialItem = {
    id: 'graph',
    name: 'Graph',
    kind: 'spatial',
    position: { x: 395, y: 0 },
    spec: { kind: 'graph', expressionId: formula.id, parameters: { marker: 2 } },
  };
  await open(page, [formula, graph]);

  const plot = page.getByTestId('object-graph');
  await expect(plot.getByText('No real values in this view')).toBeVisible();
  await expect(plot.locator('[data-scene-id="sample-label"]')).toHaveCount(0);

  await edit(page, formula.id, 'y=x+1');
  await expect(plot.getByText('(2, 3)', { exact: true })).toBeVisible();
  await page.reload();
  await expect(plot.getByText('(2, 3)', { exact: true })).toBeVisible();
});
