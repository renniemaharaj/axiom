import { expect, test, type Page } from '@playwright/test';
import { parse } from '../src/lib/engine/mathematics/expression';
import type { ExpressionItem, Project, SpatialItem } from '../src/lib/workspace/project';

async function open(page: Page, source: string, bound?: SpatialItem) {
  const expression: ExpressionItem = {
    id: 'math',
    name: 'Expression',
    kind: 'expression',
    position: { x: 100, y: 70 },
    expressions: [parse(source)],
  };
  const project: Project = {
    version: 1, name: 'Interaction tests', clips: [],
    items: bound ? [expression, bound] : [expression], links: [],
  };
  await page.addInitScript(saved => {
    if (!localStorage.getItem('axiom.workspace.v1')) localStorage.setItem('axiom.workspace.v1', JSON.stringify(saved));
  }, project);
  await page.goto('/');
  return page.getByTestId('object-math');
}

async function saved(page: Page): Promise<Project> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('axiom.workspace.v1')!));
}

test('translates, normalizes and consumes a pending percentage in separate steps', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const model: SpatialItem = {
    id: 'model', name: 'Number line', kind: 'spatial', position: { x: 115, y: 285 },
    spec: { kind: 'number-line', expressionId: 'math', parameters: {} },
  };
  const tile = await open(page, '25%*240', model);
  const history = tile.getByRole('button', { name: 'Inspect solution history' });
  const readout = page.locator('.computed-result strong');
  const binding = page.getByTestId('object-model').getByRole('group', { name: 'Spatial representation' });
  const overlay = page.locator('.math-overlay');
  const apply = overlay.getByRole('button', { name: 'Apply transformation', exact: true });
  const badge = tile.getByRole('button', { name: /Select pending decimal shift left/ });
  const linkedValue = await binding.innerHTML();
  const originalHeight = await tile.evaluate(element => element.getBoundingClientRect().height);
  await expect(readout).toHaveText('60');
  await expect(history).toHaveCount(0);

  await tile.getByRole('button', { name: 'Select %', exact: true }).click();
  await page.getByRole('button', { name: 'Translate percentage to pending shift' }).click();
  await expect(history).toHaveText('2 / 2');
  await expect(badge).toHaveAttribute('data-shift-count', '2');
  await expect(tile.getByRole('button', { name: 'Select 240', exact: true })).toBeVisible();
  const viewport = tile.getByRole('group', { name: 'Expression workspace' });
  expect(await viewport.evaluate(element => element.scrollHeight <= element.clientHeight
    && element.scrollWidth <= element.clientWidth)).toBe(true);
  await tile.getByRole('button', { name: 'Select 25', exact: true }).click();
  const normalize = page.getByRole('button', { name: 'Normalize paired factors' });
  await expect(normalize.locator('svg path')).toBeVisible();
  await normalize.click();
  await expect(overlay.getByRole('button', { name: 'Balanced' })).toHaveAttribute('aria-pressed', 'true');
  await overlay.getByLabel('Multiply 25, divide 240').fill('3');
  await expect(overlay.getByLabel('Live transformation preview')).toBeVisible();
  await expect(tile.locator('.symbol.active')).toHaveCount(2);
  await expect(history).toHaveText('2 / 2');
  expect(await binding.innerHTML()).toBe(linkedValue);
  await apply.click();
  await expect(history).toHaveText('3 / 3');
  await expect(tile.getByRole('button', { name: 'Select 75', exact: true })).toBeVisible();
  await expect(tile.getByRole('button', { name: 'Select 80', exact: true })).toBeVisible();
  await expect(badge).toHaveAttribute('data-shift-count', '2');

  await badge.click();
  await overlay.getByLabel('Apply pending shift to').selectOption({ label: '80' });
  await overlay.getByLabel('Decimal places').fill('1');
  await apply.click();
  await expect(tile.getByRole('button', { name: 'Select 8', exact: true })).toBeVisible();
  await expect(badge).toHaveAttribute('data-shift-count', '1');

  await tile.getByRole('button', { name: 'Select ×', exact: true }).click();
  await page.getByRole('button', { name: 'Execute operation', exact: true }).click();
  await expect(tile.getByRole('button', { name: 'Select 600', exact: true })).toBeVisible();
  await badge.click();
  await apply.click();
  await expect(history).toHaveText('6 / 6');
  await expect(badge).toHaveCount(0);
  expect(await tile.evaluate(element => element.getBoundingClientRect().height)).toBeCloseTo(originalHeight);
  await expect(tile.getByRole('button', { name: 'Select 60', exact: true })).toBeVisible();
  const committed = await saved(page);
  expect(committed.clips).toHaveLength(0);
  expect(await binding.innerHTML()).toBe(linkedValue);

  await tile.getByRole('button', { name: 'Previous solution step' }).click();
  await expect(badge).toHaveAttribute('data-shift-count', '1');
  await tile.getByRole('button', { name: 'Previous solution step' }).click();
  await tile.getByRole('button', { name: 'Previous solution step' }).click();
  await expect(badge).toHaveAttribute('data-shift-count', '2');
  await tile.getByRole('button', { name: 'Next solution step' }).click();
  await expect(badge).toHaveAttribute('data-shift-count', '1');
  await expect(readout).toHaveText('60');
  expect(await binding.innerHTML()).toBe(linkedValue);
  expect(await saved(page)).toEqual(committed);
  await history.click();
  await page.getByRole('button', { name: 'Add to timeline' }).click();
  expect((await saved(page)).clips).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('commits valid drags, keeps invalid drops out of history, and preserves tile position', async ({ page }) => {
  const tile = await open(page, '2+3+4');
  const original = (await saved(page)).items[0].position;
  const source = await tile.getByRole('button', { name: 'Select 4', exact: true }).boundingBox();
  const target = await tile.getByRole('button', { name: 'Select 2', exact: true }).boundingBox();
  if (!source || !target) throw new Error('Missing drag geometry.');

  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + 2, target.y + target.height / 2, { steps: 12 });
  await expect(page.locator('.math-drag-ghost')).toContainText('4+2+3');
  await page.mouse.up();
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveText('2 / 2');
  const afterDrag = await saved(page);
  expect(afterDrag.items[0].position).toEqual(original);

  const moved = await tile.getByRole('button', { name: 'Select 4', exact: true }).boundingBox();
  if (!moved) throw new Error('Missing moved glyph.');
  await page.mouse.move(moved.x + moved.width / 2, moved.y + moved.height / 2);
  await page.mouse.down();
  await page.mouse.move(moved.x + 30, moved.y + 180, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByRole('status').filter({ hasText: 'no valid transformation' })).toBeVisible();
  expect(await saved(page)).toEqual(afterDrag);
});

test('branches from a browsed step, updates a linked fraction only on committed changes, and persists resizing', async ({ page }) => {
  const model: SpatialItem = {
    id: 'model', name: 'Model', kind: 'spatial', position: { x: 110, y: 270 },
    spec: { kind: 'fraction-circle', expressionId: 'math', parameters: {} },
  };
  const tile = await open(page, '2/4', model);
  const fraction = page.getByTestId('object-model');
  const parts = fraction.getByRole('group', { name: 'Spatial representation' }).locator('line');
  await expect(parts).toHaveCount(4);
  await page.getByRole('button', { name: 'Model', exact: true }).click();
  const follow = page.getByRole('checkbox', { name: 'Follow written denominator' });
  await follow.uncheck();
  await expect(parts).toHaveCount(2);
  await follow.check();
  await expect(parts).toHaveCount(4);
  await tile.getByRole('button', { name: 'Select fraction bar', exact: true }).click();
  await page.getByRole('button', { name: 'Execute operation', exact: true }).click();
  await expect(fraction.getByRole('group', { name: 'Spatial representation' }).locator('line')).toHaveCount(2);
  await tile.getByRole('button', { name: 'Previous solution step' }).click();
  await expect(fraction.getByRole('group', { name: 'Spatial representation' }).locator('line')).toHaveCount(2);
  await tile.getByRole('button', { name: 'Select 2', exact: true }).click();
  await page.getByRole('button', { name: 'Shift decimal left', exact: true }).click();
  await expect(page.getByLabel('Live transformation preview')).toBeVisible();
  await expect(fraction.getByRole('group', { name: 'Spatial representation' }).locator('line')).toHaveCount(2);
  await page.getByRole('button', { name: 'Apply on new branch' }).click();
  await expect(fraction.getByText('5%', { exact: true })).toBeVisible();

  await tile.getByRole('button', { name: 'Inspect solution history' }).click();
  await expect(page.getByRole('group', { name: 'Solution history' }).locator('.history-list button')).toHaveCount(3);
  await page.getByRole('button', { name: 'Close mathematical actions' }).click();
  const handle = page.getByRole('button', { name: 'Resize Expression Tile' });
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  const item = (await saved(page)).items[0] as ExpressionItem;
  expect(item.dimensions?.width).toBeGreaterThan(318);
  expect(item.dimensions?.height).toBeGreaterThanOrEqual(140);
  const corner = await handle.boundingBox();
  if (!corner || !item.dimensions) throw new Error('Missing resize handle.');
  await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
  await page.mouse.down();
  await page.mouse.move(corner.x + 46, corner.y + 40, { steps: 8 });
  await page.mouse.up();
  const resized = (await saved(page)).items[0] as ExpressionItem;
  expect(resized.dimensions?.width).toBeGreaterThan(item.dimensions.width);
  await page.reload();
  const reloaded = (await saved(page)).items[0] as ExpressionItem;
  expect(reloaded.dimensions).toEqual(resized.dimensions);
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveText('2 / 2');
  await expect(fraction.getByText('5%', { exact: true })).toBeVisible();
});

test('uses contextual glyphs on a compact dark touch layout', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 520, height: 780 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  try {
    const tile = await open(page, '25*240');
    await page.getByRole('button', { name: 'Use dark theme' }).click();
    await tile.getByRole('button', { name: 'Select 25', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Shift decimal left', exact: true }).locator('svg')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Shift decimal right', exact: true }).locator('svg')).toBeVisible();
    await page.getByRole('button', { name: 'Normalize paired factors', exact: true }).tap();
    await expect(page.getByLabel('Compatible factors').locator('option:checked')).toHaveText('240 · Rank 1');
    const overlay = await page.locator('.math-overlay').boundingBox();
    expect(overlay?.x).toBeGreaterThanOrEqual(0);
    expect((overlay?.x ?? 0) + (overlay?.width ?? 0)).toBeLessThanOrEqual(520);
    await page.getByRole('button', { name: 'Close mathematical actions' }).tap();
    await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('creates one original step on entry and restores authored revisions with undo and redo', async ({ page }) => {
  await open(page, '0');
  await page.getByRole('button', { name: 'Workspace files', exact: true }).click();
  await page.getByRole('button', { name: 'New workspace' }).click();
  await page.getByRole('button', { name: 'Add expression', exact: true }).click();
  const editor = page.locator('#expression-source');
  await editor.fill('2+3*4');
  await editor.press('Enter');
  const tile = page.locator('.math-card.expression');
  await expect(page.locator('.computed-result strong')).toHaveText('14');
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveCount(0);
  await expect(tile.getByRole('button', { name: 'Select +', exact: true })).toBeVisible();
  const root = (await saved(page)).items[0] as ExpressionItem;
  expect(root.derivation?.steps).toHaveLength(1);

  const multiply = tile.getByRole('button', { name: 'Select ×', exact: true });
  await multiply.focus();
  await page.keyboard.press('Alt+Enter');
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveText('2 / 2');
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeDisabled();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(tile.getByRole('button', { name: 'Select 12', exact: true })).toBeVisible();
});

test('substitutes a variable by dragging an equation source to a second tile', async ({ page }) => {
  const project: Project = {
    version: 1,
    name: 'Substitution',
    clips: [],
    links: [],
    items: [
      { id: 'source', name: 'Given value', kind: 'expression', expressions: [parse('a=5')], position: { x: 25, y: 55 } },
      { id: 'target', name: 'Target', kind: 'expression', expressions: [parse('2a+a')], position: { x: 400, y: 55 } },
    ],
  };
  await page.addInitScript(saved => localStorage.setItem('axiom.workspace.v1', JSON.stringify(saved)), project);
  await page.goto('/');
  const from = await page.getByTestId('object-source').getByRole('button', { name: 'Select a', exact: true }).boundingBox();
  const tile = page.getByTestId('object-target');
  const to = await tile.getByRole('button', { name: 'Select a', exact: true }).first().boundingBox();
  if (!from || !to) throw new Error('Missing substitution glyphs.');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 16 });
  await expect(page.locator('.math-drag-ghost')).toContainText('2*5+5');
  await page.mouse.up();
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveCount(0);
  await page.locator('.math-overlay').getByRole('button', { name: 'Apply transformation', exact: true }).click();
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveText('2 / 2');
  await expect(tile.getByRole('button', { name: 'Select 5', exact: true })).toHaveCount(2);
  const item = (await saved(page)).items[1] as ExpressionItem;
  expect(item.derivation?.steps.at(-1)?.changes[0].change.request?.sourceReference?.tile).toBe('source');
});

test('accepts a valid manual normalization scale outside the recommended balance', async ({ page }) => {
  const tile = await open(page, '25*24');
  await tile.getByRole('button', { name: 'Select 25', exact: true }).click();
  await page.getByRole('button', { name: 'Normalize paired factors', exact: true }).click();
  await page.getByLabel('Multiply 25, divide 24').fill('25');
  await expect(page.getByText('Exceeds the recommended factor balance')).toBeVisible();
  await expect(page.getByLabel('Live transformation preview')).toBeVisible();
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveCount(0);
  await page.locator('.math-overlay').getByRole('button', { name: 'Apply transformation', exact: true }).click();
  await expect(tile.getByRole('button', { name: 'Select 625', exact: true })).toBeVisible();
  await expect(tile.getByRole('button', { name: 'Select 0.96', exact: true })).toBeVisible();
  await expect(page.locator('.computed-result strong')).toHaveText('600');
});

test('uses Individual and Balanced in the same shift controls and propagates only the change in value', async ({ page }) => {
  const model: SpatialItem = {
    id: 'model', name: 'Fraction', kind: 'spatial', position: { x: 110, y: 270 },
    spec: { kind: 'fraction-bar', expressionId: 'math', followWrittenDenominator: false, parameters: {} },
  };
  const tile = await open(page, '25%*2', model);
  const fraction = page.getByTestId('object-model');
  const panel = page.locator('.math-overlay');
  await expect(fraction.getByText('50%', { exact: true })).toBeVisible();

  await tile.getByRole('button', { name: 'Select %', exact: true }).click();
  await page.getByRole('button', { name: 'Translate percentage to pending shift' }).click();
  await tile.getByRole('button', { name: 'Select 2', exact: true }).click();
  await page.getByRole('button', { name: 'Shift decimal left', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Individual' })).toHaveAttribute('aria-pressed', 'true');
  await panel.getByRole('button', { name: 'Balanced' }).click();
  await expect(panel.getByLabel('Balanced shift method').locator('option:checked')).toHaveText('Use pending 2-place shift');
  await expect(panel.getByText('Applied 1 of 2 places. Value preserved.')).toBeVisible();
  await panel.getByRole('button', { name: 'Apply transformation', exact: true }).click();
  await expect(fraction.getByText('50%', { exact: true })).toBeVisible();
  await expect(tile.getByRole('button', { name: /pending decimal shift left/ })).toHaveAttribute('data-shift-count', '1');

  await tile.getByRole('button', { name: 'Select 0.2', exact: true }).click();
  await page.getByRole('button', { name: 'Shift decimal left', exact: true }).click();
  await expect(panel.getByLabel('Live transformation preview')).toBeVisible();
  await expect(fraction.getByText('50%', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Apply transformation', exact: true }).click();
  await expect(fraction.getByText('5%', { exact: true })).toBeVisible();
  await tile.getByRole('button', { name: 'Previous solution step' }).click();
  await expect(fraction.getByText('5%', { exact: true })).toBeVisible();
});
