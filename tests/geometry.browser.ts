import { expect, test, type Page, type Locator } from '@playwright/test';
import { shapeIds, shapes } from '../src/lib/engine/geometry/definitions';
import { geometryItem, recordGeometry } from '../src/lib/workspace/geometry';
import { format, parse } from '../src/lib/engine/mathematics/expression';
import { required } from '../src/lib/invariant';
import type { ExpressionItem, Project } from '../src/lib/workspace/project';
import { savedWorkspace } from './workspace-fixture';

async function open(page: Page, items: Project['items'] = []): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript((items) => {
    if (localStorage.getItem('axiom.workspace.v1')) return;
    localStorage.setItem(
      'axiom.workspace.v1',
      JSON.stringify({ version: 1, name: 'Geometry', items, links: [], clips: [] }),
    );
  }, items);
  await page.goto('/');
}

async function shape(page: Page, name: string) {
  const region = page.getByRole('region', { name: 'Mathematical Progression' });
  const group = region.getByRole('button', { name: /Geometry and measurement/ });
  if ((await group.getAttribute('aria-expanded')) === 'false') await group.click();
  const geometry = region.getByRole('button', { name: 'Geometry', exact: true });
  if ((await geometry.getAttribute('aria-expanded')) === 'false') await geometry.click();
  await page.getByRole('button', { name: 'Create ' + name, exact: true }).click();
  const item = required((await savedWorkspace(page)).items.at(-1), 'Missing shape item');
  const card = page.getByTestId('object-' + item.id);
  await expect(card.locator('.diagram')).toBeVisible();
  return card;
}

async function editDimension(page: Page, tile: Locator, label: string, value: string) {
  await tile
    .getByRole('button', { name: 'Edit ' + label.toLowerCase(), exact: true })
    .first()
    .click();
  const input = inspector(page).getByRole('textbox', { name: label, exact: true });
  await input.fill(value);
  await input.press('Enter');
  await expect(tile.getByRole('textbox', { name: label, exact: true })).toHaveCount(0);
}

const output = (card: Locator, key: string) =>
  card.locator('.measure-output[data-output="' + key + '"]');
const inspector = (page: Page) => page.getByRole('complementary', { name: 'Properties inspector' });

function formulaOperations(page: Page, output = 'Area') {
  return page
    .getByRole('complementary', { name: 'Workspace objects and tools' })
    .getByRole('group', { name: output + ' operations', exact: true });
}

async function areaOperations(card: Locator) {
  await output(card, 'area').getByRole('button', { name: 'Area formula', exact: true }).click();
}

test('creates every planar shape and solid from the geometry library', async ({ page }) => {
  await open(page);
  for (const id of shapeIds) {
    const name = required(shapes.get(id), 'Missing shape definition').name;
    const card = await shape(page, name);
    await expect(card.locator('.diagram svg path.filled').first()).toBeVisible();
    await expect(card.getByRole('button', { name: /^Connect (Area|Surface area)$/ })).toBeVisible();
    await expect(card.locator('.measure-output').first()).toHaveAttribute('data-state', 'valid');
  }
  expect((await savedWorkspace(page)).items).toHaveLength(shapeIds.length);
});

test('edits a symbolic rectangle, converts area, restores history and builds a reverse equation', async ({
  page,
}) => {
  await open(page);
  const rectangle = await shape(page, 'Rectangle');
  await expect(rectangle.getByLabel('15 cm²', { exact: true })).toBeVisible();
  await editDimension(page, rectangle, 'Length', '2x+3');
  await editDimension(page, rectangle, 'Width', 'x');
  await expect(rectangle.locator('.diagram')).toHaveAttribute('data-schematic', 'true');
  await expect(output(rectangle, 'perimeter')).toHaveAttribute('data-state', 'unresolved');
  const assign = inspector(page).getByRole('textbox', { name: 'Assign x', exact: true });
  await assign.fill('3');
  await assign.press('Tab');
  await expect(rectangle.getByLabel('24 cm', { exact: true })).toBeVisible();
  await inspector(page).getByText('Unit overrides', { exact: true }).click();
  await inspector(page).getByLabel('Area unit', { exact: true }).selectOption('mm²');
  await expect(rectangle.getByLabel('2700 mm²', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(rectangle.getByLabel('27 cm²', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(rectangle.getByLabel('2700 mm²', { exact: true })).toBeVisible();
  await assign.fill('');
  await assign.press('Tab');
  await editDimension(page, rectangle, 'Width', '5');
  await editDimension(page, rectangle, 'Length', 'x');
  await areaOperations(rectangle);
  await formulaOperations(page)
    .getByRole('button', { name: 'Solve for a dimension', exact: true })
    .click();
  await formulaOperations(page).getByRole('textbox', { name: 'Known measurement' }).fill('4000');
  await formulaOperations(page).getByRole('button', { name: 'Make equation', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Rectangle area', exact: true })).toBeVisible();
  const item = required((await savedWorkspace(page)).items.at(-1), 'Missing reverse calculation');
  if (item.kind !== 'expression') throw new Error('Expected equation');
  expect(item.expressions[0]).toMatchObject({ kind: 'operation', op: '=' });
});

test('connects expression, shape and expression measurement ports and recovers after an invalid edit', async ({
  page,
}) => {
  const input: ExpressionItem = {
    id: 'source',
    name: 'Input side',
    kind: 'expression',
    position: { x: 0, y: 50 },
    expressions: [parse('x=4')],
  };
  const receiver: ExpressionItem = {
    id: 'receiver',
    name: 'Double area',
    kind: 'expression',
    position: { x: 800, y: 50 },
    expressions: [parse('2A')],
  };
  await open(page, [input, geometryItem('square', 'square', { x: 410, y: 0 }), receiver]);
  const source = page.locator('.svelte-flow__node[data-id="source"]');
  const square = page.getByTestId('object-square');
  const result = page.getByTestId('object-receiver');
  await source
    .locator('[data-handleid="branch:main"]')
    .dragTo(square.locator('[data-handleid="input:geometry:s"]'));
  await expect(
    square.getByRole('button', { name: 'Side (connected)', exact: true }).first(),
  ).toBeDisabled();
  await square
    .locator('[data-handleid="geometry:area"]')
    .dragTo(page.locator('.svelte-flow__node[data-id="receiver"] [data-state="available"]'));
  await expect(result.getByText('Value 32 cm²')).toBeVisible();
  await page.getByRole('button', { name: 'Input side', exact: true }).click();
  const editor = page.getByRole('textbox', { name: 'Expression', exact: true });
  await editor.fill('x=-2');
  await editor.press('Enter');
  await expect(output(square, 'area')).toHaveAttribute('data-state', 'invalid');
  await editor.fill('x=6');
  await editor.press('Enter');
  await expect(result.getByText('Value 72 cm²')).toBeVisible();
  await expect.poll(async () => (await savedWorkspace(page)).links.length).toBe(2);
  await page.reload();
  await expect(result.getByText('Value 72 cm²')).toBeVisible();
});

test('keeps visualization resizing separate from derivation and dimensional scaling', async ({
  page,
}) => {
  await open(page, [
    geometryItem('cuboid', 'solid', { x: 0, y: 0 }),
    geometryItem('triangle', 'triangle', { x: 460, y: 0 }),
  ]);
  const solid = page.getByTestId('object-solid');
  await page.getByRole('button', { name: 'Cuboid', exact: true }).click();
  await expect(solid.getByLabel('30 cm³', { exact: true })).toBeVisible();
  const initial = required((await savedWorkspace(page)).items[0], 'Missing cuboid');
  const edge = solid.locator('.geometry-edge-hit').first();
  const start = await edge.evaluate((path) => {
    if (!(path instanceof SVGPathElement)) throw new Error('Missing outline path');
    const matrix = path.getScreenCTM();
    if (!matrix) throw new Error('Missing outline coordinates');
    const point = path.getPointAtLength(path.getTotalLength() * 0.28).matrixTransform(matrix);
    return { x: point.x, y: point.y };
  });
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x, start.y - 12, { steps: 5 });
  await expect(edge).toHaveAttribute('data-resizing', '');
  await page.mouse.up();
  const resized = required((await savedWorkspace(page)).items[0], 'Missing cuboid');
  if (resized.kind !== 'expression') throw new Error('Expected solid');
  expect(resized.geometryScale).toBeDefined();
  expect(resized).toEqual({ ...initial, geometryScale: resized.geometryScale });
  await expect(solid.getByLabel('30 cm³', { exact: true })).toBeVisible();
  await inspector(page).getByText('Transformations', { exact: true }).click();
  await inspector(page).getByRole('button', { name: 'Show volume layers' }).click();
  await expect(solid.getByText('Multiply the base area', { exact: false })).toBeVisible();
  await inspector(page).getByRole('textbox', { name: 'Scale factor' }).fill('3');
  await inspector(page).getByRole('button', { name: 'Scale', exact: true }).click();
  await expect(output(solid, 'volume')).toHaveAttribute('data-state', 'valid');
  await page.getByRole('button', { name: 'Use dark theme', exact: true }).click();
  await expect(solid.locator('.diagram')).toBeVisible();
});

test('collects a symbolic perimeter with the standard expression transformations', async ({ page }) => {
  await open(page);
  const rectangle = await shape(page, 'Rectangle');
  await editDimension(page, rectangle, 'Length', '2x+3');
  await editDimension(page, rectangle, 'Width', 'x');
  await output(rectangle, 'perimeter')
    .getByRole('button', { name: 'Perimeter formula', exact: true })
    .click();
  await formulaOperations(page, 'Perimeter')
    .getByRole('button', { name: 'Open formula in expression tile' })
    .click();
  await expect(inspector(page).getByLabel('Measurement unit')).toHaveValue('cm');
  await inspector(page).getByLabel('Operation', { exact: true }).selectOption('simplify');
  await inspector(page).getByRole('button', { name: 'Apply transformation', exact: true }).click();
  const item = required((await savedWorkspace(page)).items.at(-1), 'Missing expression');
  if (item.kind !== 'expression') throw new Error('Expected expression');
  expect(item.derivation?.steps.at(-1)?.conditions[0]).toContain('Required: x>0');
  const written = item.expressions[0];
  if (!written) throw new Error('Missing perimeter');
  expect(format(written)).toBe('6x+6');
});

test('replays a geometric derivation and keeps the measured shape unchanged when resizing its tile', async ({
  page,
}) => {
  await open(page, [geometryItem('triangle', 'triangle', { x: 0, y: 0 })]);
  const triangle = page.getByTestId('object-triangle');
  await inspector(page).getByText('Transformations', { exact: true }).click();
  await inspector(page).getByRole('button', { name: 'Derive area', exact: true }).click();
  await expect(triangle.getByText('A congruent copy', { exact: false })).toBeVisible();
  await expect(triangle.getByLabel('6', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Derive geometry formula', exact: true }).click();
  await expect(triangle.getByText('A congruent copy', { exact: false })).toBeVisible({ timeout: 6000 });
  const resize = page.getByRole('button', { name: 'Resize Triangle Tile', exact: true });
  await resize.focus();
  await resize.press('ArrowRight');
  const saved = required((await savedWorkspace(page)).items[0], 'Missing triangle');
  expect(saved.dimensions?.width).toBeGreaterThan(350);
  await expect(triangle.getByLabel('6', { exact: true })).toBeVisible();
});

test('edits a shared side in the Inspector and cancels incomplete or incompatible drafts', async ({
  page,
}) => {
  await open(page);
  const square = await shape(page, 'Square');
  const labels = square.getByRole('button', { name: 'Edit side', exact: true });
  await expect(labels).toHaveCount(4);
  await expect(square.getByRole('textbox', { name: 'Side', exact: true })).toHaveCount(0);
  await editDimension(page, square, 'Side', '1/2 m');
  await expect(output(square, 'area').getByLabel('2500 cm²', { exact: true })).toBeVisible();
  await expect(labels).toHaveCount(4);
  for (const label of await labels.all()) {
    await expect(label.locator('svg')).toContainText('1');
    await expect(label).toContainText('m');
  }

  await labels.last().click();
  const source = inspector(page).getByRole('textbox', { name: 'Side', exact: true });
  await source.fill('2x+');
  await source.press('Enter');
  await expect(source).toHaveAttribute('aria-invalid', 'true');
  await expect(output(square, 'area').getByLabel('2500 cm²', { exact: true })).toBeVisible();
  await source.fill('5 cm²');
  await source.press('Enter');
  await expect(inspector(page).getByRole('alert')).toContainText('unit must match');
  await source.press('Escape');
  await expect(labels.last()).toBeFocused();
  await expect(source).toHaveValue('1/2 m');

  await inspector(page).getByText('Dimension symbols', { exact: true }).click();
  const symbol = inspector(page).getByRole('textbox', { name: 'Side symbol', exact: true });
  await symbol.fill('q');
  await symbol.press('Tab');
  await expect(output(square, 'area').getByRole('button', { name: 'Area formula' })).toContainText('q');
  await expect(square.locator('[data-handleid="input:geometry:s"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(output(square, 'area').getByRole('button', { name: 'Area formula' })).toContainText('s');
});

test('verifies formula rewrites in place and retains wired outputs when visibility changes', async ({
  page,
}) => {
  const receiver: ExpressionItem = {
    id: 'receiver',
    name: 'Double area',
    kind: 'expression',
    position: { x: 520, y: 0 },
    expressions: [parse('2A')],
  };
  await open(page, [geometryItem('rectangle', 'rectangle', { x: 0, y: 0 }), receiver]);
  const rectangle = page.getByTestId('object-rectangle');
  const consumer = page.getByTestId('object-receiver');
  await rectangle
    .locator('[data-handleid="geometry:area"]')
    .dragTo(page.locator('.svelte-flow__node[data-id="receiver"] [data-state="available"]'));
  await expect(consumer.getByText('Value 30 cm²')).toBeVisible();
  await areaOperations(rectangle);
  await formulaOperations(page)
    .getByRole('button', { name: 'Propose equivalent expression', exact: true })
    .click();
  const rewrite = formulaOperations(page).getByRole('textbox', {
    name: 'Equivalent expression',
    exact: true,
  });
  await rewrite.fill('l+w');
  await rewrite.press('Enter');
  await expect(formulaOperations(page).getByRole('alert')).toContainText('changes the formula');
  await expect(consumer.getByText('Value 30 cm²')).toBeVisible();
  await rewrite.fill('wl');
  await rewrite.press('Enter');
  await expect(output(rectangle, 'area').getByRole('button', { name: 'Area formula' })).toHaveText(
    'A=wl',
  );
  await expect(rectangle.getByRole('button', { name: 'Formula overlay for Area' })).toHaveText('A=wl');
  await expect(consumer.getByText('Value 30 cm²')).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(output(rectangle, 'area').getByRole('button', { name: 'Area formula' })).toHaveText(
    'A=lw',
  );
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(output(rectangle, 'area').getByRole('button', { name: 'Area formula' })).toHaveText(
    'A=wl',
  );

  await inspector(page).getByRole('checkbox', { name: 'Show Area output', exact: true }).uncheck();
  await inspector(page).getByRole('checkbox', { name: 'Show Diagonal output', exact: true }).uncheck();
  await expect(rectangle.locator('[data-handleid="geometry:area"]')).toBeVisible();
  await expect(rectangle.locator('[data-handleid="geometry:diagonal"]')).toHaveCount(0);
  await expect(consumer.getByText('Value 30 cm²')).toBeVisible();
  expect((await savedWorkspace(page)).links).toHaveLength(1);
  await page.reload();
  await expect(rectangle.locator('[data-handleid="geometry:area"]')).toBeVisible();
  await expect(consumer.getByText('Value 30 cm²')).toBeVisible();
});

test('fits a wide tile, keeps labels apart and toggles visualization layers independently', async ({
  page,
}) => {
  const rectangle = geometryItem('rectangle', 'wide', { x: 0, y: 0 });
  await open(page, [{ ...rectangle, dimensions: { width: 650, height: 590 } }]);
  const tile = page.getByTestId('object-wide');
  const diagram = tile.locator('.diagram');
  const columns = await tile
    .getByLabel('Geometry measurements')
    .evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length);
  expect(columns).toBeGreaterThan(1);
  const cardBounds = required(await tile.boundingBox(), 'Missing sized tile');
  const left = required(
    await tile.locator('[data-handleid="geometry:area"]').boundingBox(),
    'Missing left output',
  );
  const right = required(
    await tile.locator('[data-handleid="geometry:perimeter"]').boundingBox(),
    'Missing right output',
  );
  expect(Math.abs(left.x - cardBounds.x)).toBeLessThan(25);
  expect(Math.abs(right.x + right.width - cardBounds.x - cardBounds.width)).toBeLessThan(25);

  const labels = await diagram
    .locator('.label-anchor')
    .evaluateAll((nodes) => nodes.map((element) => element.getBoundingClientRect()));
  expect(labels).toHaveLength(4);
  for (const [index, a] of labels.entries()) {
    for (const b of labels.slice(index + 1)) {
      expect(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).toBe(false);
    }
  }

  const preferences = inspector(page);
  await preferences.getByRole('switch', { name: 'Area shading', exact: true }).uncheck();
  await expect(diagram.locator('path.filled')).toHaveCount(0);
  await expect(tile.getByRole('button', { name: 'Formula overlay for Area' })).toBeVisible();
  await preferences.getByRole('switch', { name: 'Formula inside shape', exact: true }).uncheck();
  await expect(tile.getByRole('button', { name: 'Formula overlay for Area' })).toHaveCount(0);
  await expect(output(tile, 'area').getByRole('button', { name: 'Area formula' })).toBeVisible();
  await preferences.getByRole('switch', { name: 'Measurement grid', exact: true }).check();
  await preferences.getByRole('switch', { name: 'Diagonals', exact: true }).check();
  await expect(diagram.locator('.derived-label')).toContainText('D');
  await preferences.getByRole('switch', { name: 'Dimension labels', exact: true }).uncheck();
  await expect(diagram.locator('.label-anchor')).toHaveCount(0);
  await expect(diagram.locator('[data-handleid="input:geometry:l"]')).toBeVisible();
  await page.getByRole('button', { name: 'Use dark theme', exact: true }).click();
  await expect(tile.getByLabel('15 cm²', { exact: true })).toBeVisible();
});

test('substitutes and expands a result on its owning geometry tile', async ({ page }) => {
  await open(page);
  const rectangle = await shape(page, 'Rectangle');
  await editDimension(page, rectangle, 'Length', '2x+3');
  await editDimension(page, rectangle, 'Width', 'x');
  await areaOperations(rectangle);
  await formulaOperations(page)
    .getByRole('button', { name: 'Substitute dimensions', exact: true })
    .click();
  await output(rectangle, 'area').getByRole('button', { name: 'Area result', exact: true }).click();
  const operations = formulaOperations(page);
  const transform = operations.getByRole('button', { name: 'Replace operator', exact: true });
  await transform.click();
  await operations.getByLabel('Geometry operation').selectOption('expand');
  await formulaOperations(page).getByRole('button', { name: 'Apply', exact: true }).click();
  await transform.click();
  await operations.getByLabel('Geometry operation').selectOption('simplify');
  await formulaOperations(page).getByRole('button', { name: 'Apply', exact: true }).click();
  const items = (await savedWorkspace(page)).items;
  expect(items).toHaveLength(1);
  const item = required(items[0], 'Missing rectangle');
  if (item.kind !== 'expression') throw new Error('Expected geometry expression');
  const current = required(item.derivation?.steps.at(-1), 'Missing formula transformation');
  const expression = required(
    current.geometry?.representations?.['result:area']?.expression,
    'Missing result representation',
  );
  expect(format(expression)).toBe('2x^2+3x');
  await expect(output(rectangle, 'area').getByRole('button', { name: 'Area formula' })).toHaveText(
    'A=lw',
  );
  expect(current.conditions[0]).toContain('Required: x>0');
});

test('opens formula controls in the left sidebar without resizing the tile', async ({ page }) => {
  const item = geometryItem('triangle', 'triangle', { x: 0, y: 0 });
  await open(page, [{ ...item, geometryView: { visibility: { overlay: true } } }]);
  const triangle = page.getByTestId('object-triangle');
  const overlay = triangle.getByRole('button', { name: 'Formula overlay for Area', exact: true });
  const operations = formulaOperations(page);
  const before = await triangle.evaluate((tile) => [tile.clientWidth, tile.clientHeight]);

  await overlay.click();
  await expect(operations).toBeVisible();
  expect(await operations.evaluate((panel) => panel.scrollWidth)).toBe(
    await operations.evaluate((panel) => panel.clientWidth),
  );
  await expect(triangle.getByRole('group', { name: 'Area operations' })).toHaveCount(0);
  const panel = required(await operations.boundingBox(), 'Missing sidebar operations');
  const after = required(await triangle.boundingBox(), 'Missing triangle bounds');
  expect(panel.x + panel.width).toBeLessThan(after.x);
  expect(await triangle.evaluate((tile) => [tile.clientWidth, tile.clientHeight])).toEqual(before);
  const close = operations.getByRole('button', { name: 'Close formula operations', exact: true });
  await expect(close).toBeFocused();
  await close.press('Escape');
  await expect(operations).toHaveCount(0);
  await expect(overlay).toBeFocused();

  await page.getByRole('button', { name: 'Collapse workspace panel', exact: true }).click();
  await overlay.click();
  await expect(operations).toBeVisible();
  await expect(triangle.getByLabel('6', { exact: true })).toBeVisible();
});

test('types into the shared Inspector editor from a focused dimension label', async ({ page }) => {
  await open(page, [geometryItem('rectangle', 'rectangle', { x: 0, y: 0 })]);
  const tile = page.getByTestId('object-rectangle');
  const length = tile.getByRole('button', { name: 'Edit length', exact: true });
  const width = tile.getByRole('button', { name: 'Edit width', exact: true });

  await expect(length.first()).toHaveCSS('cursor', 'pointer');
  await expect(length.first().locator('svg text')).toHaveCSS('cursor', 'pointer');

  await length.first().click();
  await expect(length.first()).toBeFocused();
  for (const label of await length.all()) await expect(label).toHaveAttribute('aria-pressed', 'true');
  const editor = inspector(page).getByRole('textbox', { name: 'Length', exact: true });
  await expect(editor).toHaveValue('5');
  await expect(tile.locator('input, textarea, [contenteditable]')).toHaveCount(0);

  await page.keyboard.type('12');
  await expect(editor).toBeFocused();
  await expect(editor).toHaveValue('12');
  await expect(tile.getByLabel('15 cm²', { exact: true })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(tile.getByLabel('36 cm²', { exact: true })).toBeVisible();
  for (const label of await length.all()) await expect(label.locator('svg')).toHaveText('12');

  await width.first().click();
  await page.keyboard.press('F2');
  await expect(inspector(page).getByRole('textbox', { name: 'Width', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(width.first()).toBeFocused();
  await expect(tile.locator('input, textarea, [contenteditable]')).toHaveCount(0);
});

test('uses the same typography for equivalent Inspector and formula controls', async ({ page }) => {
  await open(page, [geometryItem('triangle', 'triangle', { x: 0, y: 0 })]);
  const triangle = page.getByTestId('object-triangle');
  const right = inspector(page);
  const left = formulaOperations(page);
  const typography = (locator: Locator) =>
    locator.evaluate((element) => {
      const { fontFamily, fontSize, fontWeight, lineHeight } = getComputedStyle(element);
      return { fontFamily, fontSize, fontWeight, lineHeight };
    });

  await triangle.getByRole('button', { name: 'Edit base', exact: true }).click();
  const dimension = right.getByRole('textbox', { name: 'Base', exact: true });
  const sourceType = await typography(dimension);
  await dimension.fill('5');
  const actionType = await typography(right.getByRole('button', { name: 'Apply dimension' }));
  const titleType = await typography(right.getByRole('textbox', { name: 'Object name' }));
  const controlType = await typography(right.getByLabel('Default measurement unit'));

  await areaOperations(triangle);
  expect(await typography(left.getByRole('heading', { name: 'Triangle · Area' }))).toEqual(titleType);
  await left.getByRole('button', { name: 'Replace operator', exact: true }).click();
  expect(await typography(left.getByLabel('Geometry operation'))).toEqual(controlType);
  expect(await typography(left.getByRole('button', { name: 'Apply', exact: true }))).toEqual(actionType);

  await left.getByRole('button', { name: 'Propose equivalent expression' }).click();
  expect(await typography(left.getByRole('textbox', { name: 'Equivalent expression' }))).toEqual(
    sourceType,
  );
  expect(await left.evaluate((panel) => panel.scrollWidth)).toBe(
    await left.evaluate((panel) => panel.clientWidth),
  );
});

test('reveals formula tools on demand and wraps their icons in a narrow Workspace', async ({ page }) => {
  await open(page, [geometryItem('cube', 'cube', { x: 0, y: 0 })]);
  const cube = page.getByTestId('object-cube');
  await output(cube, 'volume').getByRole('button', { name: 'Volume formula' }).click();

  const panel = formulaOperations(page, 'Volume');
  const toolbar = panel.getByRole('toolbar', { name: 'Formula actions' });
  const replace = toolbar.getByRole('button', { name: 'Replace operator' });
  const rewrite = toolbar.getByRole('button', { name: 'Propose equivalent expression' });
  const solve = toolbar.getByRole('button', { name: 'Solve for a dimension' });
  const operation = panel.getByLabel('Geometry operation');
  const preview = panel.getByLabel('Interactive mathematical notation');
  const rows = () =>
    toolbar
      .getByRole('button')
      .evaluateAll(
        (buttons) => new Set(buttons.map((button) => button.getBoundingClientRect().top)).size,
      );

  await expect(toolbar.getByRole('button')).toHaveCount(5);
  expect(await rows()).toBe(1);
  await expect(operation).toHaveCount(0);
  await expect(panel.getByRole('button', { name: 'Apply', exact: true })).toHaveCount(0);
  await expect(panel.getByRole('textbox')).toHaveCount(0);

  await replace.hover();
  await expect(panel.getByRole('tooltip')).toHaveText('Replace operator');
  await page.mouse.move(0, 0);
  await page.keyboard.press('Tab');
  await replace.focus();
  await replace.press('ArrowRight');
  await expect(rewrite).toBeFocused();
  await expect(panel.getByRole('tooltip')).toHaveText('Propose equivalent expression');

  await rewrite.press('ArrowLeft');
  await replace.press('Enter');
  await expect(replace).toHaveAttribute('aria-expanded', 'true');
  await expect(operation).toHaveValue('replace-operator');
  await expect(operation).toBeFocused();
  await expect(preview).toBeVisible();
  const apply = panel.getByRole('button', { name: 'Apply', exact: true });
  const argument = panel.getByRole('textbox', { name: 'Operation argument' });
  await expect(apply).toBeDisabled();
  await argument.fill('+');
  await apply.click();
  await expect(panel.getByRole('alert')).toContainText('changes the relationship');
  await apply.press('Escape');
  await expect(replace).toBeFocused();
  await expect(operation).toHaveCount(0);

  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await page.setViewportSize({ width: 750, height: 900 });
  await expect.poll(rows).toBeGreaterThan(1);
  await solve.click();
  await expect(solve).toHaveAttribute('aria-expanded', 'true');
  await expect(panel.getByRole('textbox', { name: 'Known measurement' })).toBeFocused();
  await solve.click();
  await expect(panel.getByRole('textbox', { name: 'Known measurement' })).toHaveCount(0);
  await expect(solve).toHaveAttribute('aria-expanded', 'false');
});

test('explains unavailable measurement actions without removing the formula preview', async ({
  page,
}) => {
  await open(page);
  const rectangle = await shape(page, 'Rectangle');
  await editDimension(page, rectangle, 'Length', '');
  await areaOperations(rectangle);

  const panel = formulaOperations(page);
  const substitute = panel.getByRole('button', { name: 'Substitute dimensions' });
  await expect(panel.getByLabel('Interactive mathematical notation')).toBeVisible();
  await expect(substitute).toBeDisabled();
  await substitute.hover();
  await expect(panel.getByRole('tooltip')).toContainText('Requires Length, Width.');
});

test('edits a derived altitude through the shared editor and restores it through history', async ({
  page,
}) => {
  await open(page, [geometryItem('triangle', 'triangle', { x: 0, y: 0 })]);
  const triangle = page.getByTestId('object-triangle');
  await expect(triangle.locator('[data-scene-id="dimension-a-line"]')).toHaveAttribute(
    'data-geometry-feature',
    'a h',
  );
  await inspector(page).getByText('Edit parameters', { exact: true }).click();
  const height = inspector(page).getByRole('button', { name: 'Edit perpendicular height parameter' });
  await height.focus();
  await height.press('Enter');
  const source = inspector(page).getByRole('textbox', { name: 'Perpendicular height', exact: true });
  await expect(source).toBeFocused();
  await source.fill('6');
  await source.press('Enter');
  const given = triangle.getByRole('button', { name: 'Edit perpendicular height' });
  await expect(given).toHaveAttribute('data-measurement', 'conflicting');
  await expect(output(triangle, 'area')).toHaveAttribute('data-state', 'valid');
  await expect(output(triangle, 'perimeter')).toHaveAttribute('data-state', 'valid');

  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(given).toHaveCount(0);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(given).toHaveAttribute('data-measurement', 'conflicting');
  await given.click();
  await inspector(page).getByRole('button', { name: 'Derive automatically' }).click();
  await expect(given).toHaveCount(0);
  await expect(source).toBeFocused();

  await inspector(page).getByLabel('Explore relationship', { exact: true }).selectOption('altitude');
  await expect(triangle.getByText('Pythagoras for altitude', { exact: true })).toBeVisible();
  await triangle.getByText('Pythagoras for altitude', { exact: true }).click();
  const explore = triangle.getByRole('button', {
    name: 'Open explored relationship in expression tile',
  });
  await explore.focus();
  await explore.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Expression', exact: true })).toHaveValue(/h\^2/);
});

test('selects and persists an SSA alternative without renaming side connectors', async ({ page }) => {
  await open(page, [geometryItem('triangle', 'triangle', { x: 0, y: 0 })]);
  const triangle = page.getByTestId('object-triangle');
  await triangle.getByText('Triangle', { exact: true }).click();
  await inspector(page).getByRole('button', { name: 'Clear explicit measurements' }).click();
  await editDimension(page, triangle, 'Side a', '7');
  await editDimension(page, triangle, 'Base', '10');
  await editDimension(page, triangle, 'Angle A', '30°');

  const diagram = triangle.locator('.diagram');
  const choices = inspector(page).getByLabel('Triangle solution', { exact: true });
  await expect(diagram).toHaveAttribute('data-schematic', 'true');
  await expect(choices.locator('option')).toHaveCount(3);
  await choices.focus();
  await choices.press('End');
  await expect(diagram).toHaveAttribute('data-schematic', 'false');

  await inspector(page).getByLabel('Selected base', { exact: true }).selectOption('a');
  await inspector(page).getByLabel('Show all parameter connectors', { exact: true }).check();
  await expect(triangle.locator('[data-handleid="input:geometry:b"]')).toHaveCount(1);
  await expect(triangle.locator('[data-handleid="input:geometry:a"]')).toHaveCount(1);
  await page.reload();
  const saved = required((await savedWorkspace(page)).items[0], 'Missing saved triangle');
  if (saved.kind !== 'expression') throw new Error('Expected a triangle tile');
  expect(saved.derivation?.steps.at(-1)?.geometry?.triangle?.base).toBe('a');
});

test('plots a shared trigonometric expression and follows its angle mode', async ({ page }) => {
  const expression: ExpressionItem = {
    id: 'sine',
    name: 'Sine',
    kind: 'expression',
    position: { x: 0, y: 0 },
    expressions: [parse('y=sin(x)')],
  };
  await open(page, [
    expression,
    {
      id: 'graph',
      name: 'Graph',
      kind: 'spatial',
      position: { x: 410, y: 0 },
      spec: { kind: 'graph', expressionId: expression.id, parameters: { xMin: -2, xMax: 6, marker: 2 } },
    },
  ]);
  const graph = page.getByTestId('object-graph');
  const curve = graph.locator('[data-scene-id="curve"] path');
  await expect(curve).toBeVisible();
  const radians = await curve.getAttribute('d');
  await page.getByTestId('object-sine').getByText('Sine', { exact: true }).click();
  await inspector(page).getByLabel('Angle mode', { exact: true }).selectOption('deg');
  await expect(curve).not.toHaveAttribute('d', radians ?? '');
  const saved = required((await savedWorkspace(page)).items[0], 'Missing saved expression');
  if (saved.kind !== 'expression') throw new Error('Expected expression');
  expect(saved.derivation?.steps.at(-1)?.angleMode).toBe('deg');
});

test('updates classification live and shows all three cosine-rule variants', async ({ page }) => {
  await open(page, [geometryItem('triangle', 'triangle', { x: 0, y: 0 })]);
  const tile = page.getByTestId('object-triangle');
  await tile.getByText('Triangle', { exact: true }).click();
  const shape = tile.locator('.diagram path.filled').first();
  const original = await shape.getAttribute('d');
  await inspector(page).getByLabel('Classification', { exact: true }).selectOption('obtuse');
  await expect(shape).not.toHaveAttribute('d', original ?? '');
  await expect(tile.locator('.diagram')).toHaveAttribute('data-schematic', 'true');
  await inspector(page).getByLabel('Classification', { exact: true }).selectOption('right');
  await expect(tile.locator('[data-scene-id="triangle-angle-C"]')).toBeVisible();
  const relationship = inspector(page).getByLabel('Explore relationship', { exact: true });
  const actions = inspector(page).getByRole('group', { name: 'Triangle actions' });
  const openRelationship = actions.getByRole('button', { name: 'Open relationship in expression tile' });
  const clearMeasurements = actions.getByRole('button', { name: 'Clear explicit measurements' });
  await expect(openRelationship).toBeDisabled();
  await expect(openRelationship).toHaveText('');
  await expect(clearMeasurements).toHaveText('');
  await relationship.selectOption('cosine');
  await expect(tile.locator('.derivation svg')).toHaveCount(3);
  await relationship.focus();
  await page.keyboard.press('Tab');
  await expect(openRelationship).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(clearMeasurements).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await openRelationship.press('Enter');
  const expression = inspector(page).getByRole('textbox', { name: 'Expression', exact: true });
  await expect(expression).toHaveValue(/c\^2=a\^2\+b\^2-2abcos\(C°\)/);
  await expect(expression).toHaveValue(/a=sqrt/);
  await expect(expression).toHaveValue(/b=sqrt/);
  await expect(expression).toHaveValue(/c=sqrt/);
});

test('uses named base and height from whole-structure wires on the general input', async ({ page }) => {
  const triangle = recordGeometry(
    geometryItem('triangle', 'triangle', { x: 430, y: 20 }),
    'original',
    { kind: 'triangle', settings: { classification: 'right' }, label: 'Set right angle' },
    'right',
  );
  const measurements: ExpressionItem[] = ['b=3', 'h=4'].map((expression, index) => ({
    id: 'measurement-' + index,
    name: 'Measurement',
    kind: 'expression',
    position: { x: 0, y: index * 180 },
    expressions: [parse(expression)],
  }));
  await open(page, [...measurements, triangle]);
  const tile = page.getByTestId('object-triangle');
  const generalInput = page.locator(
    '.svelte-flow__node[data-id="triangle"] [data-state="available"][data-handleid]',
  );
  for (const measurement of measurements) {
    await page
      .locator(`.svelte-flow__node[data-id="${measurement.id}"]`)
      .getByLabel('Connect whole structure')
      .dragTo(generalInput);
  }
  const area = output(tile, 'area');
  await expect(area.getByLabel('6', { exact: true })).toBeVisible();
  await expect(output(tile, 'perimeter').getByLabel('12', { exact: true })).toBeVisible();
  await expect(tile.getByText('Fully determined', { exact: true })).toBeVisible();
  await expect(tile.locator('.dimension-port')).toHaveCount(0);
  await expect(generalInput).toBeVisible();
  const dimensions = tile.locator('.diagram');
  const baseLine = dimensions.locator('[data-scene-id="dimension-b-line"]');
  const baseSymbol = area
    .getByRole('button', { name: 'Area formula', exact: true })
    .locator('[data-geometry-feature="b"]');
  await baseSymbol.hover();
  await expect(baseLine).toHaveAttribute('data-feature-active', 'true');
  const line = required(await baseLine.boundingBox(), 'Missing dimension line');
  await page.mouse.move(line.x + line.width / 4, line.y + line.height / 2);
  await expect(baseSymbol).toHaveAttribute('data-feature-active', 'true');

  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(tile.locator('[data-handleid="input:geometry:b"]')).toHaveCount(0);
  await expect(tile.locator('[data-handleid="input:geometry:h"]')).toBeVisible();
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  const links = (await savedWorkspace(page)).links;
  expect(links).toHaveLength(2);
  await expect(area.getByLabel('6', { exact: true })).toBeVisible();

  await tile.getByText('Triangle', { exact: true }).click();
  const controls = inspector(page);
  await controls.getByLabel('Dimension lines', { exact: true }).uncheck();
  await expect(baseLine).toHaveCount(0);
  await controls.getByLabel('Dimension lines', { exact: true }).check();
  await expect(baseLine).toHaveCount(1);
  const detail = controls.getByLabel('Annotation detail');
  const hypotenuse = dimensions.locator('[data-annotation="c"]');
  await expect(hypotenuse).toContainText('5');
  await expect(hypotenuse.locator('.feature-equation')).toHaveCount(2);
  await expect(area.locator('.formula-substitution')).toContainText('3');
  await expect(output(tile, 'perimeter').locator('.formula-substitution')).toContainText('4');
  await detail.selectOption('symbols');
  await expect(hypotenuse).toHaveText('c');
  await detail.selectOption('values');
  await expect(hypotenuse).toHaveText(/c.*=.*5/);
  await detail.selectOption('relationships');
  await expect(hypotenuse.locator('.feature-equation')).toHaveCount(2);

  async function checkAnnotations() {
    await expect(dimensions.locator('.feature-label.positioned')).toHaveCount(6);
    expect(
      await dimensions.locator('.feature-label.positioned').evaluateAll((nodes) => {
        const card = nodes[0]?.closest('article')?.getBoundingClientRect();
        const boxes = nodes.map((node) => node.getBoundingClientRect());
        return (
          !!card &&
          boxes.every(
            (box, index) =>
              box.left >= card.left &&
              box.right <= card.right &&
              box.top >= card.top &&
              box.bottom <= card.bottom &&
              boxes
                .slice(0, index)
                .every(
                  (other) =>
                    box.right <= other.left ||
                    box.left >= other.right ||
                    box.bottom <= other.top ||
                    box.top >= other.bottom,
                ),
          )
        );
      }),
    ).toBe(true);
    await expect(dimensions.locator('[data-annotation="A"]')).toContainText('53.13');
    await expect(dimensions.locator('[data-annotation="B"]')).toContainText('36.87');
    await expect(dimensions.locator('[data-annotation="C"]')).toContainText('90');
  }

  await checkAnnotations();
  await page.getByRole('button', { name: 'Use dark theme', exact: true }).click();
  const resize = page.getByRole('button', { name: 'Resize from right of Triangle' });
  for (let step = 0; step < 15; step++) await resize.press('ArrowLeft');
  await page.getByRole('button', { name: 'Zoom out' }).click();
  await checkAnnotations();
  for (let step = 0; step < 13; step++) await resize.press('ArrowLeft');
  await checkAnnotations();
  await expect(area.getByLabel('6', { exact: true })).toBeVisible();
  expect((await savedWorkspace(page)).links).toEqual(links);

  await page.reload();
  await expect(area.getByLabel('6', { exact: true })).toBeVisible();
  await expect(hypotenuse.locator('.feature-equation')).toHaveCount(2);
});

test('replays a surveyed incline and displays radians without changing the drawing', async ({
  page,
}) => {
  const item = geometryItem('triangle', 'triangle', { x: 0, y: 0 });
  const blank = recordGeometry(item, 'original', { kind: 'triangle-clear' }, 'clear');
  const base = recordGeometry(
    blank,
    'clear',
    { kind: 'dimension-source', key: 'b', text: '10' },
    'base',
  );
  await open(page, [base]);
  const tile = page.getByTestId('object-triangle');
  const controls = inspector(page);
  await controls.getByText('Direction and distances', { exact: true }).click();
  await controls.getByLabel('Direction mode').selectOption('elevation');
  await controls.getByLabel('Vertical foot at C').check();
  const incline = controls.getByLabel('Measured incline');
  await incline.fill('30°');
  await incline.press('Tab');
  const label = tile.locator('[data-annotation="survey-incline"]');
  await expect(label.getByRole('group', { name: 'Angle of elevation' })).toContainText('30');
  const triangle = tile.locator('[data-scene-id="geometry-face-0"] path');
  const elevationPath = await triangle.getAttribute('d');
  await controls.getByLabel('Angle display').selectOption('rad');
  await expect(label).toContainText('π');
  await expect(triangle).toHaveAttribute('d', elevationPath ?? '');
  await controls.getByLabel('Direction mode').selectOption('depression');
  await expect(label.getByRole('group', { name: 'Angle of depression' })).toContainText('π');
  await expect(triangle).not.toHaveAttribute('d', elevationPath ?? '');
  await page.reload();
  await expect(label.getByRole('group', { name: 'Angle of depression' })).toContainText('π');
});

test('wires a cosine-rule equation to a missing side and recalculates its formula live', async ({
  page,
}) => {
  const position = { x: 430, y: 20 };
  let triangle = geometryItem('triangle', 'triangle', position);
  for (const [key, text] of [
    ['c', ''],
    ['C', '90°'],
  ] as const) {
    triangle = recordGeometry(
      triangle,
      required(triangle.derivation, 'Missing history').head,
      { kind: 'dimension-source', key, text },
      'measure-' + key,
    );
  }
  const equation: ExpressionItem = {
    id: 'cosine',
    name: 'Side equation',
    kind: 'expression',
    position: { x: 0, y: 0 },
    expressions: [parse('c^2=a^2+b^2-2a*b*cos(C°)')],
  };
  await open(page, [equation, { ...triangle, geometryView: { showAllInputs: true } }]);
  const tile = page.getByTestId('object-triangle');
  await page
    .locator('.svelte-flow__node[data-id="cosine"] [data-handleid="branch:main"]')
    .dragTo(tile.locator('[data-handleid="input:geometry:c"]'));
  const side = tile.getByRole('button', { name: 'Side c (connected)', exact: true });
  await expect(side).toContainText('5');
  await expect(side).toHaveAttribute('data-provenance', 'input');
  await expect(side.locator('.feature-equation')).toHaveCount(2);
  await editDimension(page, tile, 'Side a', '9');
  await expect(side).toContainText('97');
  await inspector(page).getByLabel('Show all parameter connectors', { exact: true }).uncheck();
  await expect(tile.locator('[data-handleid="input:geometry:c"]')).toBeVisible();
  expect((await savedWorkspace(page)).links[0]?.targetHandle).toBe('input:geometry:c');
});

test('morphs a geometry diagram as the timeline is scrubbed and honors reduced motion', async ({
  page,
}) => {
  const rectangle = recordGeometry(
    geometryItem('rectangle', 'rectangle', { x: 0, y: 0 }),
    'original',
    { kind: 'dimension-source', key: 'l', text: '12' },
    'expand',
  );
  await open(page, [rectangle]);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const tile = page.getByTestId('object-rectangle');
  const shape = tile.locator('[data-scene-id="geometry-face-0"] path');
  const scrubber = page.getByRole('slider', { name: 'Scrub timeline' });
  await scrubber.fill('0');
  await expect(tile.getByLabel('15 cm²', { exact: true })).toBeVisible();
  const first = required(await shape.getAttribute('d'), 'Missing initial shape');

  await scrubber.fill('0.625');
  await expect(shape).not.toHaveAttribute('d', first);
  const middle = required(await shape.getAttribute('d'), 'Missing interpolated shape');
  await expect(tile.getByLabel('15 cm²', { exact: true })).toBeVisible();

  await scrubber.fill('1.25');
  await expect(tile.getByLabel('36 cm²', { exact: true })).toBeVisible();
  await expect(shape).not.toHaveAttribute('d', middle);
  const last = required(await shape.getAttribute('d'), 'Missing final shape');
  expect(last).not.toBe(first);
  await scrubber.fill('0.625');
  await expect(shape).toHaveAttribute('d', middle);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await scrubber.fill('0.75');
  await expect(shape).toHaveAttribute('d', first);

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await scrubber.fill('0');
  await page.getByRole('button', { name: 'Play timeline' }).click();
  await expect
    .poll(async () => {
      const current = await shape.getAttribute('d');
      return !!current && current !== first && current !== last;
    })
    .toBe(true);
  await expect(shape).toHaveAttribute('d', last);
});
