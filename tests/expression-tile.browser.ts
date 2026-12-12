import { expressionItem, savedWorkspace } from './workspace-fixture';
import { required } from '../src/lib/invariant';
import { expect, test, type Page } from '@playwright/test';
import { format, parse, walk } from '../src/lib/engine/mathematics/expression';
import { beginDerivation, branchOutput, recordStep, stepAt } from '../src/lib/workspace/derivations';
import { previewRule } from '../src/lib/engine/transformations/registry';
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
    version: 1,
    name: 'Interaction tests',
    clips: [],
    items: bound ? [expression, bound] : [expression],
    links: [],
  };
  await page.addInitScript((saved) => {
    if (!localStorage.getItem('axiom.workspace.v1'))
      localStorage.setItem('axiom.workspace.v1', JSON.stringify(saved));
  }, project);
  await page.goto('/');
  return page.getByTestId('object-math');
}

test('translates, normalizes and consumes a pending percentage in separate steps', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const model: SpatialItem = {
    id: 'model',
    name: 'Number line',
    kind: 'spatial',
    position: { x: 115, y: 285 },
    spec: { kind: 'number-line', expressionId: 'math', parameters: {} },
  };
  const tile = await open(page, '25%*240', model);
  const history = tile.getByRole('button', { name: 'Inspect solution history' });
  const readout = page.locator('.computed-result strong');
  const binding = page
    .getByTestId('object-model')
    .getByRole('group', { name: 'Spatial representation' });
  const overlay = page.locator('.math-overlay');
  const apply = overlay.getByRole('button', { name: 'Apply transformation', exact: true });
  const badge = tile.getByRole('button', { name: /Select pending decimal shift left/ });
  const linkedValue = await binding.innerHTML();
  const originalHeight = await tile.evaluate((element) => element.getBoundingClientRect().height);
  await expect(readout).toHaveText('60');
  await expect(history).toHaveCount(0);

  await tile.getByRole('button', { name: 'Select %', exact: true }).click();
  await page.getByRole('button', { name: 'Translate percentage to pending shift' }).click();
  await expect(history).toHaveText('2 / 2');
  await expect(badge).toHaveAttribute('data-shift-count', '2');
  await expect(tile.getByRole('button', { name: 'Select 240', exact: true })).toBeVisible();
  const viewport = tile.getByRole('group', { name: 'Expression workspace' });
  expect(
    await viewport.evaluate(
      (element) =>
        element.scrollHeight <= element.clientHeight && element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
  await tile.getByRole('button', { name: 'Select 25', exact: true }).click();
  const normalize = page.getByRole('button', { name: 'Normalize paired factors' });
  await expect(normalize.locator('svg path')).toBeVisible();
  await normalize.click();
  await expect(overlay.getByRole('button', { name: 'Balanced' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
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
  expect(await tile.evaluate((element) => element.getBoundingClientRect().height)).toBeCloseTo(
    originalHeight,
  );
  await expect(tile.getByRole('button', { name: 'Select 60', exact: true })).toBeVisible();
  const committed = await savedWorkspace(page);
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
  expect(await savedWorkspace(page)).toEqual(committed);
  const lane = page.getByRole('group', { name: 'Main transformations' });
  await expect(lane.locator('.clip')).toHaveCount(5);
  await expect(page.getByRole('group', { name: 'Expression timeline stack' })).toHaveCount(1);

  await page.getByRole('slider', { name: 'Scrub timeline' }).fill('1.72');
  const hint = page.locator('.math-callout[data-hint-for="math"]');
  await expect(hint).toContainText('Balance the factors');
  await expect(hint).toContainText('Multiply 25 by 3 and divide 240 by 3');
  await expect(tile.locator('.math-callout')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('commits valid drags, keeps invalid drops out of history, and preserves tile position', async ({
  page,
}) => {
  const tile = await open(page, '2+3+4');
  const original = required(
    (await savedWorkspace(page)).items[0],
    'Expected await savedWorkspace(page)).items[0]',
  ).position;
  const source = await tile.getByRole('button', { name: 'Select 4', exact: true }).boundingBox();
  const target = await tile.getByRole('button', { name: 'Select 2', exact: true }).boundingBox();
  if (!source || !target) throw new Error('Missing drag geometry.');

  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x + 2, target.y + target.height / 2, { steps: 12 });
  await expect(page.locator('.math-drag-ghost')).toContainText('4+2+3');
  await page.mouse.up();
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveText('2 / 2');
  const afterDrag = await savedWorkspace(page);
  expect(required(afterDrag.items[0], 'Expected afterDrag.items[0]').position).toEqual(original);

  const moved = await tile.getByRole('button', { name: 'Select 4', exact: true }).boundingBox();
  if (!moved) throw new Error('Missing moved glyph.');
  await page.mouse.move(moved.x + moved.width / 2, moved.y + moved.height / 2);
  await page.mouse.down();
  await page.mouse.move(moved.x + 30, moved.y + 180, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByRole('status').filter({ hasText: 'no valid transformation' })).toBeVisible();
  expect(await savedWorkspace(page)).toEqual(afterDrag);
});

test('branches from a browsed step, updates a linked fraction only on committed changes, and persists resizing', async ({
  page,
}) => {
  const model: SpatialItem = {
    id: 'model',
    name: 'Model',
    kind: 'spatial',
    position: { x: 110, y: 270 },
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
  await expect(
    fraction.getByRole('group', { name: 'Spatial representation' }).locator('line'),
  ).toHaveCount(2);
  await tile.getByRole('button', { name: 'Previous solution step' }).click();
  await expect(
    fraction.getByRole('group', { name: 'Spatial representation' }).locator('line'),
  ).toHaveCount(2);
  await tile.getByRole('button', { name: 'Select 2', exact: true }).click();
  await page.getByRole('button', { name: 'Shift decimal left', exact: true }).click();
  await expect(page.getByLabel('Live transformation preview')).toBeVisible();
  await expect(
    fraction.getByRole('group', { name: 'Spatial representation' }).locator('line'),
  ).toHaveCount(2);
  await page.getByRole('button', { name: 'Apply on new branch' }).click();
  await expect(fraction.getByText('50%', { exact: true })).toBeVisible();

  await tile.getByRole('button', { name: 'Inspect solution history' }).click();
  await expect(
    page
      .getByRole('group', { name: 'Solution history' })
      .locator('.history-list button[aria-current], .history-list button:has(strong)'),
  ).toHaveCount(3);
  await page.getByRole('button', { name: 'Close mathematical actions' }).click();
  const handle = page.getByRole('button', { name: 'Resize Expression Tile' });
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  const item = expressionItem(await savedWorkspace(page), 0);
  expect(item.dimensions?.width).toBeGreaterThan(318);
  expect(item.dimensions?.height).toBeGreaterThanOrEqual(140);
  const corner = await handle.boundingBox();
  if (!corner || !item.dimensions) throw new Error('Missing resize handle.');
  await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
  await page.mouse.down();
  await page.mouse.move(corner.x + 46, corner.y + 40, { steps: 8 });
  await page.mouse.up();
  const resized = expressionItem(await savedWorkspace(page), 0);
  expect(resized.dimensions?.width).toBeGreaterThan(item.dimensions.width);
  await page.reload();
  const reloaded = expressionItem(await savedWorkspace(page), 0);
  expect(reloaded.dimensions).toEqual(resized.dimensions);
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveText('2 / 2');
  await expect(fraction.getByText('50%', { exact: true })).toBeVisible();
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
    await expect(
      page.getByRole('button', { name: 'Shift decimal left', exact: true }).locator('svg'),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Shift decimal right', exact: true }).locator('svg'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Normalize paired factors', exact: true }).tap();
    await expect(page.getByLabel('Compatible factors').locator('option:checked')).toHaveText(
      '240 · Rank 1',
    );
    const overlay = await page.locator('.math-overlay').boundingBox();
    expect(overlay?.x).toBeGreaterThanOrEqual(0);
    expect((overlay?.x ?? 0) + (overlay?.width ?? 0)).toBeLessThanOrEqual(520);
    await page.getByRole('button', { name: 'Close mathematical actions' }).tap();
    await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('creates one original step on entry and restores authored revisions with undo and redo', async ({
  page,
}) => {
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
  const root = expressionItem(await savedWorkspace(page), 0);
  expect(root.derivation?.steps).toHaveLength(1);

  const multiply = tile.getByRole('button', { name: 'Select ×', exact: true });
  await multiply.focus();
  await page.keyboard.press('Alt+Enter');
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveText('2 / 2');
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeEnabled();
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
      {
        id: 'source',
        name: 'Given value',
        kind: 'expression',
        expressions: [parse('a=5')],
        position: { x: 25, y: 55 },
      },
      {
        id: 'target',
        name: 'Target',
        kind: 'expression',
        expressions: [parse('2a+a')],
        position: { x: 400, y: 55 },
      },
    ],
  };
  await page.addInitScript(
    (saved) => localStorage.setItem('axiom.workspace.v1', JSON.stringify(saved)),
    project,
  );
  await page.goto('/');
  const from = await page
    .getByTestId('object-source')
    .getByRole('button', { name: 'Select a', exact: true })
    .boundingBox();
  const tile = page.getByTestId('object-target');
  const to = await tile.getByRole('button', { name: 'Select a', exact: true }).first().boundingBox();
  if (!from || !to) throw new Error('Missing substitution glyphs.');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 16 });
  await expect(page.locator('.math-drag-ghost')).toContainText('2*5+5');
  await page.mouse.up();
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveCount(0);
  await page
    .locator('.math-overlay')
    .getByRole('button', { name: 'Apply transformation', exact: true })
    .click();
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveText('2 / 2');
  await expect(tile.getByRole('button', { name: 'Select 5', exact: true })).toHaveCount(2);
  const item = expressionItem(await savedWorkspace(page), 1);
  expect(
    required(
      item.derivation?.steps.at(-1)?.changes[0],
      'Expected item.derivation?.steps.at(-1)?.changes[0]',
    ).change.request?.sourceReference?.tile,
  ).toBe('source');
});

test('accepts a valid manual normalization scale outside the recommended balance', async ({ page }) => {
  const tile = await open(page, '25*24');
  await tile.getByRole('button', { name: 'Select 25', exact: true }).click();
  await page.getByRole('button', { name: 'Normalize paired factors', exact: true }).click();
  await page.getByLabel('Multiply 25, divide 24').fill('25');
  await expect(page.getByText('Exceeds the recommended factor balance')).toBeVisible();
  await expect(page.getByLabel('Live transformation preview')).toBeVisible();
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveCount(0);
  await page
    .locator('.math-overlay')
    .getByRole('button', { name: 'Apply transformation', exact: true })
    .click();
  await expect(tile.getByRole('button', { name: 'Select 625', exact: true })).toBeVisible();
  await expect(tile.getByRole('button', { name: 'Select 0.96', exact: true })).toBeVisible();
  await expect(page.locator('.computed-result strong')).toHaveText('600');
});

test('uses Individual and Balanced in the same shift controls and propagates only the change in value', async ({
  page,
}) => {
  const model: SpatialItem = {
    id: 'model',
    name: 'Fraction',
    kind: 'spatial',
    position: { x: 110, y: 270 },
    spec: {
      kind: 'fraction-bar',
      expressionId: 'math',
      followWrittenDenominator: false,
      parameters: {},
    },
  };
  const tile = await open(page, '25%*2', model);
  const fraction = page.getByTestId('object-model');
  const panel = page.locator('.math-overlay');
  await expect(fraction.getByText('50%', { exact: true })).toBeVisible();

  await tile.getByRole('button', { name: 'Select %', exact: true }).click();
  await page.getByRole('button', { name: 'Translate percentage to pending shift' }).click();
  await tile.getByRole('button', { name: 'Select 2', exact: true }).click();
  await page.getByRole('button', { name: 'Shift decimal left', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Individual' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await panel.getByRole('button', { name: 'Balanced' }).click();
  await expect(panel.getByLabel('Balanced shift method').locator('option:checked')).toHaveText(
    'Use pending 2-place shift',
  );
  await expect(panel.getByText('Applied 1 of 2 places. Value preserved.')).toBeVisible();
  await panel.getByRole('button', { name: 'Apply transformation', exact: true }).click();
  await expect(fraction.getByText('50%', { exact: true })).toBeVisible();
  await expect(tile.getByRole('button', { name: /pending decimal shift left/ })).toHaveAttribute(
    'data-shift-count',
    '1',
  );

  await tile.getByRole('button', { name: 'Select 0.2', exact: true }).click();
  await page.getByRole('button', { name: 'Shift decimal left', exact: true }).click();
  await expect(panel.getByLabel('Live transformation preview')).toBeVisible();
  await expect(fraction.getByText('50%', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Apply transformation', exact: true }).click();
  await expect(fraction.getByText('5%', { exact: true })).toBeVisible();
  await tile.getByRole('button', { name: 'Previous solution step' }).click();
  await expect(fraction.getByText('5%', { exact: true })).toBeVisible();
});

test('drags the percentage off its factor and restores the deferred shift during playback', async ({
  page,
}) => {
  const tile = await open(page, '25%*600');
  const percent = required(
    await tile.getByRole('button', { name: 'Select %', exact: true }).boundingBox(),
    "Expected await tile.getByRole('button', { name: 'Select %', exact: true }).boundingBox()",
  );
  const viewport = required(
    await tile.getByRole('group', { name: 'Expression workspace' }).boundingBox(),
    "Expected await tile.getByRole('group', { name: 'Expression workspace' }).boundingBox()",
  );
  const original = required(
    (await savedWorkspace(page)).items[0],
    'Expected await savedWorkspace(page)).items[0]',
  ).position;
  await page.mouse.move(percent.x + percent.width / 2, percent.y + percent.height / 2);
  await page.mouse.down();
  await page.mouse.move(viewport.x + viewport.width - 8, percent.y + percent.height / 2, { steps: 12 });
  await expect(page.locator('.math-drag-ghost strong')).toHaveText('%');
  await page.mouse.up();
  const shift = tile.getByRole('button', { name: /pending decimal shift left/ });
  await expect(shift).toHaveAttribute('data-shift-count', '2');
  await expect(page.locator('.computed-result strong')).toHaveText('150');
  await shift.click();
  await page.getByLabel('Apply pending shift to').selectOption({ label: '600' });
  await page.getByRole('textbox', { name: 'Decimal places' }).fill('2');
  await page.locator('.math-overlay').getByRole('button', { name: 'Apply transformation' }).click();
  await expect(tile.getByRole('button', { name: 'Select 6', exact: true })).toBeVisible();
  const current = await savedWorkspace(page);
  expect(required(current.items[0], 'Expected current.items[0]').position).toEqual(original);

  const first = page
    .getByRole('group', { name: 'Main transformations' })
    .getByRole('button', { name: 'Translate percentage to pending shift' });
  await first.click();
  await expect(first).toHaveAttribute('aria-current', 'step');
  await expect(shift).toHaveAttribute('data-shift-count', '2');
  await expect(tile.getByRole('button', { name: 'Inspect solution history' })).toHaveText('2 / 3');
  await page.getByRole('slider', { name: 'Scrub timeline' }).fill('1.3');
  await expect(page.locator('.math-callout[data-hint-for="math"]')).toBeVisible();
  await page.getByRole('button', { name: 'Playback settings', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Show explanations' }).uncheck();
  await expect(page.locator('.math-callout[data-hint-for="math"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Previous transformation' }).click();
  await expect(page.getByRole('slider', { name: 'Scrub timeline' })).toHaveValue('1.25');
  await page.getByRole('button', { name: 'Play reverse' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Scrub timeline' })).toHaveValue('0');
  expect(await savedWorkspace(page)).toEqual(current);
});

async function transform(page: Page, rule: string, argument?: string) {
  await page.getByLabel('Operation', { exact: true }).selectOption(rule);
  if (argument) await page.getByLabel('Argument', { exact: true }).fill(argument);
  await page
    .getByRole('region', { name: 'Transform', exact: true })
    .getByRole('button', { name: 'Apply transformation' })
    .click();
}

for (const constant of [8, 10]) {
  test('explores and replays the quadratic with right-hand constant ' + constant, async ({ page }) => {
    const tile = await open(page, '2(x + 3)^2 - 3x + 4 = x^2 + 2x + ' + constant);
    const result = page.locator('.computed-result strong');
    const expected = constant === 8 ? 'No real solutions' : 'x = -3, -4';
    await expect(result).toHaveText(expected);
    await transform(page, 'expand');
    const history = tile.getByRole('button', { name: 'Inspect solution history' });
    await expect(history).toBeVisible();
    const stack = page.getByRole('group', { name: 'Expression timeline stack' });
    const main = stack.getByRole('group', { name: 'Main transformations' });
    const expansion = main.getByRole('button', { name: 'Write power as repeated factors' });
    await expect(expansion).toBeVisible();

    const rightTerm = expressionItem(await savedWorkspace(page), 0);
    const tree = required(rightTerm.expressions[0], 'Expected rightTerm.expressions[0]');
    if (tree.kind !== 'operation') throw new Error('Missing equation');
    const term = required(
      walk(required(tree.args[1], 'Expected tree.args[1]')).find((node) => format(node) === '2x'),
      "Expected walk(tree.args[1]).find(node => format(node) === '2x'",
    );
    const variable = required(
      walk(term).find((node) => node.kind === 'symbol'),
      "Expected walk(term).find(node => node.kind === 'symbol'",
    );
    await tile.locator('[data-symbol=' + JSON.stringify(variable.id) + ']').click();
    await page.getByRole('button', { name: 'Select whole signed term' }).click();
    await transform(page, 'subtract-both');
    await expect(main.getByRole('button', { name: 'Remove redundant structure' })).toBeVisible();
    await transform(page, 'balance', '-(x^2+' + constant + ')');
    await transform(page, 'simplify');
    await expect(page.locator('#expression-source')).toHaveValue('x^2+7x+' + (22 - constant) + '=0');
    await expect(result).toHaveText(expected);

    if (constant === 8) {
      await transform(page, 'negative-discriminant');
      await expect(page.getByRole('status')).toContainText('The discriminant is -7');
    } else {
      await tile.getByRole('button', { name: 'Select 12', exact: true }).click();
      await page.getByRole('button', { name: 'Select equation side' }).click();
      await transform(page, 'factor');
      await expect(page.locator('#expression-source')).toHaveValue('(x+3)(x+4)=0');
      await tile.getByRole('button', { name: 'Select =', exact: true }).click();
      await transform(page, 'zero-product');
      for (const number of [3, 4]) {
        await tile.getByRole('button', { name: 'Select ' + number, exact: true }).click();
        await transform(page, 'transfer');
      }
      await expect(page.locator('#expression-source')).toHaveValue('x=-3∨x=-4');
      await expect(result).toHaveText(expected);
    }

    await expansion.click();
    await expect(expansion).toHaveAttribute('aria-current', 'step');
    await transform(page, 'swap-sides');
    const alternative = stack.getByRole('group', { name: 'Branch 1 transformations' });
    await expect(alternative.locator('.clip').first()).toBeVisible();
    await expect(stack.locator('.timeline-fork')).toHaveCount(1);
    const state = await savedWorkspace(page);
    const zoom = await page.getByLabel('Zoom level').innerText();

    await page.getByRole('button', { name: 'Play timeline' }).click();
    await expect(tile).toHaveClass(/presenting/);
    await page.getByRole('button', { name: 'Stop playback' }).click();
    await page.getByRole('button', { name: 'Playback settings', exact: true }).click();
    await page.getByLabel('Playback mode').selectOption('sequential');
    await expect(page.getByRole('checkbox', { name: 'Play Branch 1' })).toBeChecked();
    await page
      .getByRole('group', { name: 'Playback speed' })
      .getByRole('button', { name: '4×', exact: true })
      .click();
    const boundary = (await main.locator('.clip').count()) * 1.25;
    await page.getByRole('slider', { name: 'Scrub timeline' }).fill(String(boundary + 0.2));
    await expect(page.locator('.math-callout[data-hint-for="math"]')).toContainText(
      'Return to Branch 1',
    );
    await page.getByRole('button', { name: 'Play timeline' }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.getByRole('button', { name: 'Stop playback' }).click();
    await page.getByRole('button', { name: 'Playback settings', exact: true }).click();
    await page.getByLabel('Playback mode').selectOption('parallel');
    await page.getByRole('button', { name: 'Play timeline' }).click();
    const compare = tile.getByLabel('Parallel branch comparison');
    await expect(compare.locator('.branch-comparison')).toHaveCount(2);
    await expect(page.getByLabel('Zoom level')).toHaveText(zoom);
    await page.getByRole('button', { name: 'Stop playback' }).click();
    expect(await savedWorkspace(page)).toEqual(state);
  });
}

test('keeps a bound branch edge attached when its port scrolls out of view', async ({ page }) => {
  const source = parse('600');
  let history = beginDerivation([source]);
  for (let index = 0; index < 10; index++) {
    history = recordStep(history, 'original', 'branch-' + index, [
      {
        line: 0,
        change: previewRule(source, {
          rule: 'decompose',
          source: source.id,
          argument: String(index + 20),
        }),
      },
    ]);
  }
  const item: ExpressionItem = {
    id: 'math',
    name: 'Expression',
    kind: 'expression',
    position: { x: 100, y: 70 },
    expressions: stepAt(history).expressions,
    derivation: history,
  };
  const bound: SpatialItem = {
    id: 'model',
    name: 'Number line',
    kind: 'spatial',
    position: { x: 100, y: 310 },
    spec: { kind: 'number-line', parameters: {} },
  };
  const project: Project = {
    version: 1,
    name: 'Branch outputs',
    items: [item, bound],
    links: [],
    clips: [],
  };
  await page.addInitScript((raw) => {
    if (!localStorage.getItem('axiom.workspace.v1')) localStorage.setItem('axiom.workspace.v1', raw);
  }, JSON.stringify(project));
  await page.goto('/');
  const tile = page.getByTestId('object-math');
  const outputs = tile.getByLabel('Branch outputs');
  const stripSize = await outputs.evaluate((element) => ({
    client: element.clientWidth,
    scroll: element.scrollWidth,
  }));
  expect(stripSize.scroll).toBeGreaterThan(stripSize.client);
  const host = page.locator('.svelte-flow__node[data-id="math"]');
  const handle = host.locator('[data-handleid="branch:branch-1"]');
  await handle.dragTo(page.locator('.svelte-flow__node[data-id="model"] .svelte-flow__handle-top'));
  await expect(page.getByTestId('object-model').getByText('Bound to Expression')).toBeVisible();
  expect(
    required((await savedWorkspace(page)).links[0], 'Expected await savedWorkspace(page)).links[0]')
      .sourceHandle,
  ).toBe(branchOutput('branch-1'));
  await outputs.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(handle).toHaveClass(/offscreen-output/);
  await expect(page.locator('.svelte-flow__edge')).toHaveCount(1);
  await tile.getByRole('button', { name: 'Previous solution step' }).click();
  await tile.getByRole('button', { name: 'Inspect solution history' }).click();
  const solution = page.getByRole('group', { name: 'Solution history' });
  await solution.getByRole('button', { name: 'Pin this state as an output' }).click();
  await expect(outputs.getByRole('button', { name: /Pinned 1/ })).toHaveCount(1);
  await solution.getByLabel('Rename Branch 1', { exact: true }).fill('Alternative');
  await solution.getByLabel('Rename Branch 1', { exact: true }).press('Tab');
  await expect(outputs.getByRole('button', { name: 'Alternative' })).toHaveCount(1);
  await solution.getByRole('button', { name: 'Close mathematical actions' }).click();
  const editor = page.locator('#expression-source');
  await editor.fill('600\n2+3');
  await page.getByRole('button', { name: 'Apply expression' }).click();
  await expect(page.locator('.computed-result strong')).toHaveText('5');
  expect(expressionItem(await savedWorkspace(page), 0).derivation?.steps).toHaveLength(12);
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(page.locator('.studio')).toHaveClass(/dark/);
  expect(await outputs.evaluate((element) => element.clientWidth)).toBe(stripSize.client);
  await page.reload();
  await expect(page.locator('.svelte-flow__edge')).toHaveCount(1);
  expect(
    required((await savedWorkspace(page)).links[0], 'Expected await savedWorkspace(page)).links[0]')
      .sourceHandle,
  ).toBe(branchOutput('branch-1'));
});

test('replays a fully consumed percentage as one result with no extra zero or duplicate digits', async ({
  page,
}) => {
  const tile = await open(page, '25%*240');

  await tile.getByRole('button', { name: 'Select %', exact: true }).click();
  await page.getByRole('button', { name: 'Translate percentage to pending shift' }).click();
  const badge = tile.getByRole('button', { name: /Select pending decimal shift left/ });
  await badge.click();
  await page.getByLabel('Apply pending shift to').selectOption({ label: '240' });
  await page.getByRole('textbox', { name: 'Decimal places' }).fill('2');
  await page
    .locator('.math-overlay')
    .getByRole('button', { name: 'Apply transformation', exact: true })
    .click();
  await expect(badge).toHaveCount(0);
  await expect(tile.getByRole('button', { name: 'Select 2.4', exact: true })).toBeVisible();
  await tile.getByRole('button', { name: 'Select ×', exact: true }).click();
  await page.getByRole('button', { name: 'Execute operation', exact: true }).click();
  await expect(tile.getByRole('button', { name: 'Select 60', exact: true })).toBeVisible();

  const project = await savedWorkspace(page);
  const item = expressionItem(project, 0);
  expect(
    item.derivation?.steps.map((step) =>
      format(required(step.expressions[0], 'Expected step.expressions[0]')),
    ),
  ).toEqual(['25%*240', '25*240<<2', '25*2.4', '60']);

  const scrubber = page.getByRole('slider', { name: 'Scrub timeline' });
  const glyphs = () =>
    tile
      .locator('.node-body svg text')
      .evaluateAll((elements) =>
        elements.flatMap((element) =>
          Number(element.parentElement?.getAttribute('opacity') ?? 1) > 0.01
            ? [element.textContent]
            : [],
        ),
      );
  await scrubber.fill('2.5');
  expect(await glyphs()).toEqual(['25', '×', '2.4']);
  await scrubber.fill('2.8');
  expect(await glyphs()).toEqual(['25', '×', '2.4']);
  await expect(page.locator('.math-callout')).toBeVisible();
  await expect(page.locator('.math-callout')).toContainText('Multiply these two factors');
  await expect(page.locator('.math-callout')).toContainText('25 × 2.4 = 60');
  await expect(tile.locator('.node-body svg path')).toHaveCount(1);
  const clip = page.getByRole('button', { name: 'Execute operation', exact: true });
  await expect(clip).toHaveClass(/playing/);
  await expect(clip.locator('svg')).toHaveCount(0);
  await scrubber.fill('3.45');
  expect(await glyphs()).toEqual(['60']);
  await scrubber.fill('3.75');
  expect(await glyphs()).toEqual(['60']);
  expect(await savedWorkspace(page)).toEqual(project);

  await scrubber.fill('2.8');
  const hint = page.locator('.math-callout[data-hint-for="math"]');
  await expect(hint).toHaveAttribute('data-side', 'above');
  const header = required(
    await tile.locator('.card-heading').boundingBox(),
    "Expected await tile.locator('.card-heading').boundingBox()",
  );
  const canvas = required(
    await page.getByLabel('Mathematical workspace').boundingBox(),
    "Expected await page.getByLabel('Mathematical workspace').boundingBox()",
  );
  await page.mouse.move(header.x + header.width / 2, header.y + header.height / 2);
  await page.mouse.down();
  await page.mouse.move(header.x + header.width / 2, canvas.y + header.height / 2 + 9, { steps: 10 });
  await expect(hint).toHaveAttribute('data-side', 'below');
  await page.mouse.up();
  await expect(hint).toBeVisible();

  const placed = required(await hint.boundingBox(), 'Expected await hint.boundingBox()');
  const moved = required(await tile.boundingBox(), 'Expected await tile.boundingBox()');
  expect(placed.y).toBeGreaterThanOrEqual(moved.y + moved.height);
  expect(placed.y + placed.height).toBeLessThanOrEqual(canvas.y + canvas.height);
  expect(await glyphs()).toEqual(['25', '×', '2.4']);
  await expect(scrubber).toHaveValue('2.8');
  expect(expressionItem(await savedWorkspace(page), 0).derivation).toEqual(item.derivation);
});

test('animates the connected coordinate plane with the same clip as x+1 through x+5', async ({
  page,
}) => {
  const plane: SpatialItem = {
    id: 'plane',
    name: 'Coordinate plane',
    kind: 'spatial',
    position: { x: 465, y: 80 },
    spec: { kind: 'plane', parameters: { marker: 0 } },
  };
  const tile = await open(page, 'x+1', plane);
  const graph = page.getByTestId('object-plane').getByRole('group', { name: 'Spatial representation' });
  await expect(graph.locator('path')).toHaveCount(0);
  await page
    .locator('.svelte-flow__node[data-id="math"] [data-handleid="branch:main"]')
    .dragTo(page.locator('.svelte-flow__node[data-id="plane"] .svelte-flow__handle-top'));
  await expect(graph.getByText('(0, 1)', { exact: true })).toBeVisible();

  for (const addend of [2, 3, 4, 5]) {
    await page.locator('#expression-source').fill('x+' + addend);
    await page.getByRole('button', { name: 'Apply expression' }).click();
  }
  await expect(graph.getByText('(0, 5)', { exact: true })).toBeVisible();
  const project = await savedWorkspace(page);
  const scrubber = page.getByRole('slider', { name: 'Scrub timeline' });
  const curve = graph.locator('path');

  await scrubber.fill('1.25');
  await expect(graph.getByText('(0, 2)', { exact: true })).toBeVisible();
  const before = await curve.getAttribute('d');
  await scrubber.fill('1.875');
  await expect(graph.getByText('(0, 2.5)', { exact: true })).toBeVisible();
  const middle = await curve.getAttribute('d');
  expect(middle).not.toBe(before);
  await scrubber.fill('2.5');
  await expect(graph.getByText('(0, 3)', { exact: true })).toBeVisible();
  expect(await curve.getAttribute('d')).not.toBe(middle);
  await expect(tile.locator('.node-body svg text')).toHaveText(['x', '+', '3']);

  await page.getByRole('button', { name: 'Previous transformation' }).click();
  await expect(graph.getByText('(0, 2)', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Play reverse' }).click();
  await expect(graph.getByText('(0, 1)', { exact: true })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Scrub timeline' })).toHaveValue('0');
  await page.getByRole('button', { name: 'Stop playback' }).click();
  await expect(graph.getByText('(0, 5)', { exact: true })).toBeVisible();
  expect(await savedWorkspace(page)).toEqual(project);
});

test('scales percentage explanations with the tile and draws no generic arrow at low zoom', async ({
  page,
}) => {
  const tile = await open(page, '25%*240');
  await tile.getByRole('button', { name: 'Select %', exact: true }).click();
  await page.getByRole('button', { name: 'Translate percentage to pending shift' }).click();
  await page.getByRole('slider', { name: 'Scrub timeline' }).fill('0.47');
  const hint = page.locator('.math-callout[data-hint-for="math"]');
  await expect(hint).toBeVisible();
  const initialHint = required(await hint.boundingBox(), 'Expected await hint.boundingBox()');

  const zoom = page.getByLabel('Zoom level');
  const zoomLevel = async () => parseInt(await zoom.innerText(), 10);
  while ((await zoomLevel()) > 30) {
    const previous = await zoomLevel();
    await page.getByRole('button', { name: 'Zoom out', exact: true }).click();
    await expect.poll(zoomLevel).toBeLessThanOrEqual(Math.ceil(previous / 1.2));
  }
  await expect(hint).toBeVisible();
  const hintBox = required(await hint.boundingBox(), 'Expected await hint.boundingBox()');
  const tileBox = required(await tile.boundingBox(), 'Expected await tile.boundingBox()');
  expect(hintBox.width).toBeLessThanOrEqual(tileBox.width);
  expect(hintBox.height).toBeLessThanOrEqual(tileBox.height);
  expect(hintBox.width).toBeLessThan(initialHint.width / 2);
  const label = required(
    await hint.getByText('Translate percentage to pending shift', { exact: true }).boundingBox(),
    "Expected await hint.getByText('Translate percentage to pending shift', { exact: true }).boundingBox()",
  );
  const factor = required(
    await tile.locator('svg text').getByText('25', { exact: true }).boundingBox(),
    "Expected await tile.locator('svg text').getByText('25', { exact: true }).boundingBox()",
  );
  expect(label.height).toBeLessThan(factor.height);
  await expect(tile.locator('.node-body svg > g > path')).toHaveCount(0);
});

test('moves the surviving 60 to its centered keyframe without a position jump', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const tile = await open(page, '1*60');
  await tile.getByRole('button', { name: 'Select ×', exact: true }).click();
  await page.getByRole('button', { name: 'Execute operation', exact: true }).click();
  await expect(tile.getByRole('button', { name: 'Select 60', exact: true })).toBeVisible();

  const progression = page.getByRole('region', { name: 'Mathematical Progression' });
  await progression.getByRole('button', { name: /^4 Algebra$/ }).click();
  await progression.getByRole('button', { name: 'Expression', exact: true }).click();
  const editor = page.locator('#expression-source');
  for (const input of ['x+1', 'x+2', 'x+3']) {
    await editor.fill(input);
    await editor.press('Enter');
  }

  await page.evaluate(async (): Promise<void> => {
    await document.fonts.ready;
  });
  const scrubber = page.getByRole('slider', { name: 'Scrub timeline' });
  const glyphs = tile.locator('.playback-notation > svg text');
  const operator = glyphs.filter({ hasText: /^×$/ }).locator('..');
  const result = glyphs.filter({ hasText: /^60$/ });
  async function position(time: string, phase: 'start' | 'moving' | 'finished') {
    await scrubber.fill(time);
    await expect(scrubber).toHaveValue(time);
    // Wait for the scrubbed scene, not the range input's immediate value change.
    if (phase === 'finished') await expect(glyphs).toHaveText(['60']);
    else await expect(operator).toHaveAttribute('opacity', phase === 'start' ? '1' : '0');
    await expect(result).toHaveCount(1);
    return result.evaluate((glyph): { x: number; y: number } => {
      const card = glyph.closest('.math-card');
      if (!card) throw new Error('Expected a card around the glyph.');
      const box = glyph.getBoundingClientRect();
      const bounds = card.getBoundingClientRect();
      return {
        x: box.x + box.width / 2 - bounds.x,
        y: box.y + box.height / 2 - bounds.y,
      };
    });
  }

  const first = await position('0', 'start');
  const middle = await position('0.625', 'moving');
  const endOfMotion = await position('1.249', 'moving');
  const keyframe = await position('1.25', 'finished');
  const following = await position('1.35', 'finished');

  expect(first.x - middle.x, JSON.stringify({ first, middle })).toBeGreaterThan(2);
  expect(middle.x - keyframe.x, JSON.stringify({ middle, keyframe })).toBeGreaterThan(2);
  expect(Math.abs(endOfMotion.x - keyframe.x), JSON.stringify({ endOfMotion, keyframe })).toBeLessThan(
    1,
  );
  expect(Math.abs(endOfMotion.y - keyframe.y)).toBeLessThan(1);
  expect(following).toEqual(keyframe);
  const card = required(await tile.boundingBox(), 'Expected await tile.boundingBox()');
  expect(Math.abs(keyframe.x - card.width / 2)).toBeLessThan(5);
});
