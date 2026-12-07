import { required } from '../src/lib/invariant';
import { expect, test, type Page } from '@playwright/test';
import { parse } from '../src/lib/engine/mathematics/expression';
import { rewrite } from '../src/lib/engine/transformations/transform';
import { appendChanges, demoProject } from '../src/lib/workspace/project';

async function scrubToEnd(page: Page) {
  const scrubber = page.getByRole('slider', { name: 'Scrub timeline' });
  const end = await scrubber.getAttribute('max');
  await scrubber.fill(required(end, 'Expected end'));
}

test('renders structured symbols through Svelte Flow and runs the linked rectangle animation', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const area = page.getByTestId('object-area');
  const rectangle = page.getByTestId('object-rectangle');

  await expect(page.locator('.svelte-flow__node')).toHaveCount(4);
  await expect(area.locator('[data-symbol]')).toHaveCount(13);
  await area.getByRole('button', { name: 'Select h', exact: true }).click();
  await expect(page.getByText('Selected symbol')).toBeVisible();
  await expect(page.getByText('12 u²', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Go to start', exact: true }).click();
  await expect(rectangle.getByText('48 u²')).toBeVisible();
  await page.getByRole('button', { name: 'Halve dimensions', exact: true }).click();
  await expect(rectangle.getByText('12 u²')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeVisible();
  await page.getByRole('button', { name: 'Play reverse' }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await expect(rectangle.getByText('48 u²')).toBeVisible({ timeout: 7000 });
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('edits a quadratic, moves its graph, and records an invalid rewrite', async ({ page }) => {
  await page.goto('/');
  const graph = page.getByTestId('object-graph');
  await expect(graph.getByText('(2, -1)')).toBeVisible();
  await page.getByRole('button', { name: 'Quadratic function', exact: true }).click();
  const source = page.locator('#expression-source');
  await source.fill('y=x^2-2x+2');
  await page.getByRole('button', { name: 'Apply expression' }).click();
  await scrubToEnd(page);
  await expect(graph.getByText('(2, 2)')).toBeVisible();

  await page.getByLabel('Operation', { exact: true }).selectOption('Propose rewrite');
  await page.getByLabel('Proposed expression').fill('x+7');
  await page.getByRole('button', { name: 'Apply transformation' }).click();
  await scrubToEnd(page);
  await expect(page.getByRole('status')).toContainText('different mathematical objects');
  await expect(page.getByTestId('object-quadratic')).toContainText('Invalid transformation');
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(graph.getByText('(2, 2)')).toBeVisible();
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(page.getByTestId('object-quadratic')).toContainText('Invalid transformation');
});

test('creates, drags, binds, saves and reopens a workspace', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Workspace files', exact: true }).click();
  await page.getByRole('button', { name: 'New workspace' }).click();
  await page.getByRole('button', { name: 'Add expression', exact: true }).click();
  await page.locator('#expression-source').fill('A=hb');
  await page.getByRole('button', { name: 'Apply expression' }).click();
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeDisabled();
  await page.getByRole('button', { name: /Geometry and measurement/ }).click();
  await page.getByRole('button', { name: 'Rectangle', exact: true }).click();
  await page.getByRole('button', { name: 'Fit all objects' }).click();
  const node = page.locator('.svelte-flow__node').filter({ hasText: 'Bound to Expression' });
  await expect(node).toBeVisible();
  const header = node.locator('.node-drag');
  await page.waitForTimeout(270);
  const box = required(await header.boundingBox(), 'Expected await header.boundingBox()');
  const original = await node.getAttribute('style');
  await page.mouse.move(box.x + 35, box.y + 16);
  await page.mouse.down();
  await page.mouse.move(box.x + 85, box.y + 50, { steps: 8 });
  await page.mouse.up();
  await expect.poll(() => node.getAttribute('style')).not.toBe(original);
  await page.getByRole('button', { name: 'Halve both dimensions' }).click();
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeEnabled();
  await expect(node.getByText('12 u²')).toBeVisible();

  await page.getByRole('button', { name: 'Save workspace' }).click();
  await page.reload();
  await expect(page.locator('.svelte-flow__node')).toHaveCount(2);
  await expect(page.getByText('12 u²', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(page.locator('.studio')).toHaveClass(/dark/);
  await page.getByRole('button', { name: 'Collapse inspector' }).click();
  await expect(page.getByRole('button', { name: 'Expand inspector' })).toBeVisible();
});

test('keeps playback and canvas controls responsive in Chromium', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('object-graph')).toBeVisible();
  await page.getByRole('button', { name: 'Go to start' }).click();
  await page.getByRole('button', { name: 'Play timeline' }).click();
  const timing = await page.evaluate(async () => {
    const samples: number[] = [];
    let previous = 0;
    await new Promise<void>((resolve) => {
      function measure(now: number) {
        if (previous) samples.push(now - previous);
        previous = now;
        if (samples.length >= 50) resolve();
        else requestAnimationFrame(measure);
      }
      requestAnimationFrame(measure);
    });
    const sorted = samples.sort((a, b) => a - b);
    const median = sorted[25];
    const p95 = sorted[47];
    if (median === undefined || p95 === undefined) throw new Error('Missing animation timing samples.');
    return { median, p95 };
  });
  test
    .info()
    .annotations.push({ type: 'Chromium animation timings', description: JSON.stringify(timing) });
  console.log(
    `Animation frame intervals: median ${timing.median.toFixed(1)} ms, p95 ${timing.p95.toFixed(1)} ms`,
  );
  expect(timing.median).toBeLessThan(34);
  expect(timing.p95).toBeLessThan(67);

  await page.getByRole('button', { name: 'Pause' }).click();
  const scrubber = page.getByRole('slider', { name: 'Scrub timeline' });
  await scrubber.fill('4.5');
  await expect(
    page.getByTestId('object-area').getByRole('button', { name: 'Select 2', exact: true }),
  ).toHaveCount(2);
  const zoom = page.getByLabel('Zoom level');
  const before = await zoom.innerText();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect(zoom).not.toHaveText(before);
});

test('provides a full canvas on a narrow viewport with panels available on demand', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Expand workspace panel' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Expand inspector' })).toBeVisible();
  await expect(page.getByTestId('object-area')).toBeInViewport();
  await page.getByRole('button', { name: 'Expand inspector' }).click();
  await expect(page.getByRole('complementary', { name: 'Properties inspector' })).toBeVisible();
  await page.getByRole('button', { name: 'Collapse inspector' }).click();
  await expect(page.getByTestId('object-graph')).toBeInViewport();
});

test('accepts number-row, numeric keypad, operators and equals from the canvas', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('object-area').locator('.card-heading').click();
  await page.keyboard.press('Digit8');
  const editor = page.locator('#expression-source');
  await expect(editor).toBeFocused();
  await page.keyboard.press('NumpadMultiply');
  await page.keyboard.press('Numpad4');
  await page.keyboard.press('Equal');
  await page.keyboard.press('Digit3');
  await page.keyboard.press('Numpad2');
  await expect(editor).toHaveValue('8*4=32');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inspect solution history' })).toHaveText('2 / 2');
  const area = page.getByTestId('object-area');
  await expect(area.locator('svg text')).toHaveText(['8', '×', '4', '=', '32']);
  await area.locator('.card-heading').dblclick();
  await expect(editor).toBeFocused();
});

test('keeps large rectangle dimensions fully inside the SVG and card', async ({ page }) => {
  const project = demoProject();
  const area = project.items.find((item) => item.id === 'area');
  if (area?.kind !== 'expression') throw new Error('Missing test expression');
  area.expressions = [parse('8*100000')];
  project.clips = [];
  const rectangle = project.items.find((item) => item.id === 'rectangle');
  if (rectangle?.kind !== 'spatial') throw new Error('Missing test rectangle');
  rectangle.spec.parameters = { b: 8, h: 8 };
  await page.addInitScript(
    (saved) => localStorage.setItem('axiom.workspace.v1', saved),
    JSON.stringify(project),
  );
  await page.goto('/');

  const card = page.getByTestId('object-rectangle');
  const height = card.getByText('h = 894.427191', { exact: true });
  await expect(height).toBeVisible();
  const svg = card.getByRole('group', { name: 'Spatial representation' });
  const contained = await height.evaluate(
    (label, svg) => {
      const text = label.getBoundingClientRect();
      if (!svg) throw new Error('Expected the spatial viewport.');
      const viewport = svg.getBoundingClientRect();
      return text.left >= viewport.left && text.right <= viewport.right;
    },
    await svg.elementHandle(),
  );
  expect(contained).toBe(true);
});

test('plays legacy stacks in order and frames an explicitly played collection', async ({ page }) => {
  let project = demoProject();
  project.clips = project.clips.map((clip) => ({
    ...clip,
    start: clip.start / 3,
    duration: clip.duration / 3,
  }));
  const quadratic = project.items.find((item) => item.id === 'quadratic');
  const graph = project.items.find((item) => item.id === 'graph');
  const area = project.items.find((item) => item.id === 'area');
  if (quadratic?.kind !== 'expression' || graph?.kind !== 'spatial' || area?.kind !== 'expression') {
    throw new Error('Missing timeline fixture items');
  }
  quadratic.position = { x: 1400, y: 5 };
  graph.position = { x: 2450, y: 180 };
  project = appendChanges(
    project,
    quadratic,
    [
      {
        line: 0,
        change: rewrite(
          required(quadratic.expressions[0], 'Expected quadratic.expressions[0]'),
          parse('y=x^2-2x+2'),
          'Edit quadratic',
        ),
      },
    ],
    1.4,
  );
  project = appendChanges(
    project,
    area,
    [
      {
        line: 0,
        change: rewrite(
          required(area.expressions[0], 'Expected area.expressions[0]'),
          parse('A=(hb)/4'),
          'Regroup area',
        ),
      },
    ],
    0.5,
  );

  await page.addInitScript(
    (saved) => localStorage.setItem('axiom.workspace.v1', saved),
    JSON.stringify(project),
  );
  await page.goto('/');
  const areaTrack = page.getByRole('group', { name: 'Rectangle area transformations' });
  const quadraticTrack = page.getByRole('group', { name: 'Quadratic function transformations' });
  await expect(areaTrack.getByRole('button')).toHaveCount(5);
  expect(
    required(await quadraticTrack.boundingBox(), 'Expected await quadraticTrack.boundingBox()').y,
  ).toBeGreaterThan(required(await areaTrack.boundingBox(), 'Expected await areaTrack.boundingBox()').y);

  await page.getByRole('button', { name: 'Go to start' }).click();
  await page.getByRole('button', { name: 'Play next transformation' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  const slider = page.getByRole('slider', { name: 'Scrub timeline' });
  await expect
    .poll(async () => Number(await slider.inputValue()) > 0 && Number(await slider.inputValue()) < 0.5)
    .toBe(true);
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeVisible();
  await expect(slider).toHaveValue('0.5');

  const canvas = page.getByLabel('Mathematical workspace');
  const canvasBox = required(await canvas.boundingBox(), 'Expected await canvas.boundingBox()');
  await page.mouse.move(canvasBox.x + canvasBox.width / 2, canvasBox.y + canvasBox.height / 2);
  await page.mouse.wheel(0, -950);
  const zoom = page.getByLabel('Zoom level');
  await expect.poll(async () => parseInt(await zoom.innerText())).toBeGreaterThan(70);
  await page.getByRole('button', { name: 'Play timeline' }).click();

  const quadraticNode = page.getByTestId('object-quadratic');
  const graphNode = page.getByTestId('object-graph');
  await expect(quadraticNode).toHaveClass(/presenting/);
  await expect(graphNode).toHaveClass(/presenting/);
  expect(parseInt(await zoom.innerText())).toBeGreaterThan(70);

  await quadraticTrack.getByRole('button', { name: 'Edit quadratic' }).click();
  await expect
    .poll(async () => {
      const boxes = await Promise.all([quadraticNode.boundingBox(), graphNode.boundingBox()]);
      return boxes.every(
        (box) =>
          box &&
          box.x >= canvasBox.x &&
          box.x + box.width <= canvasBox.x + canvasBox.width &&
          box.y >= canvasBox.y &&
          box.y + box.height <= canvasBox.y + canvasBox.height,
      );
    })
    .toBe(true);
  expect(parseInt(await zoom.innerText())).toBeLessThan(70);
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.getByRole('button', { name: 'Pause' }).click();
});

test('updates fraction-circle and bar subdivisions when the bound denominator changes', async ({
  page,
}) => {
  const sample = demoProject();
  const expression = sample.items.find((item) => item.id === 'area');
  if (expression?.kind !== 'expression') throw new Error('Missing fraction expression fixture');
  expression.expressions = [parse('3/4')];
  const project = {
    ...sample,
    clips: [],
    links: [],
    items: [
      expression,
      {
        id: 'fraction-circle',
        name: 'Fraction circle',
        kind: 'spatial',
        position: { x: 0, y: 195 },
        spec: { kind: 'fraction-circle', parameters: {}, expressionId: expression.id },
      },
      {
        id: 'fraction-bar',
        name: 'Fraction bar',
        kind: 'spatial',
        position: { x: 375, y: 195 },
        spec: { kind: 'fraction-bar', parameters: {}, expressionId: expression.id },
      },
    ],
  };
  await page.addInitScript(
    (saved) => localStorage.setItem('axiom.workspace.v1', saved),
    JSON.stringify(project),
  );
  await page.goto('/');

  const circle = page
    .getByTestId('object-fraction-circle')
    .getByRole('group', { name: 'Spatial representation' });
  const bar = page
    .getByTestId('object-fraction-bar')
    .getByRole('group', { name: 'Spatial representation' });
  await expect(circle.locator('line')).toHaveCount(4);
  await expect(bar.locator('line')).toHaveCount(3);

  const editor = page.locator('#expression-source');
  await editor.fill('3/10');
  await editor.press('Enter');
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeVisible();
  await expect(circle.locator('line')).toHaveCount(10);
  await expect(circle.locator('path.filled')).toHaveCount(13);
  await expect(bar.locator('line')).toHaveCount(9);
  await expect(circle.getByText('30%', { exact: true })).toBeVisible();

  await page
    .locator('.objects-section')
    .getByRole('button', { name: 'Fraction circle', exact: true })
    .click();
  const parts = page.getByRole('spinbutton', { name: 'Parts override' });
  await expect(parts).toHaveValue('');
  await parts.fill('5');
  await parts.press('Tab');
  await expect(circle.locator('line')).toHaveCount(5);
  await parts.fill('');
  await parts.press('Tab');
  await expect(circle.locator('line')).toHaveCount(10);
});

test('a canvas connection binds a quadratic to a coordinate plane and keeps it in sync', async ({
  page,
}) => {
  const sample = demoProject();
  const expression = sample.items.find((item) => item.id === 'quadratic');
  const plane = sample.items.find((item) => item.id === 'graph');

  if (expression?.kind !== 'expression' || plane?.kind !== 'spatial') {
    throw new Error('Missing coordinate plane fixtures');
  }
  expression.expressions = [parse('4x^2-5x-12=0')];
  plane.name = 'Coordinate plane';
  plane.spec = { kind: 'plane', parameters: {} };
  const project = { ...sample, items: [expression, plane], clips: [], links: [] };
  await page.addInitScript(
    (saved) => localStorage.setItem('axiom.workspace.v1', saved),
    JSON.stringify(project),
  );
  await page.goto('/');

  const graph = page.getByTestId('object-graph');
  const svg = graph.getByRole('group', { name: 'Spatial representation' });
  await expect(svg.locator('path')).toHaveCount(0);
  const source = page.locator('.svelte-flow__node[data-id="quadratic"] .svelte-flow__handle-bottom');
  const target = page.locator('.svelte-flow__node[data-id="graph"] .svelte-flow__handle-top');
  await source.dragTo(target);

  await expect(graph.getByText('Bound to Quadratic function')).toBeVisible();
  await expect(svg.locator('path')).toHaveCount(1);
  await expect(svg.getByText('(2, -6)', { exact: true })).toBeVisible();

  await page
    .locator('.objects-section')
    .getByRole('button', { name: 'Quadratic function', exact: true })
    .click();
  const editor = page.locator('#expression-source');
  await editor.fill('4x^2-5x-5=0');
  await editor.press('Enter');
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeEnabled();
  await expect(svg.getByText('(2, 1)', { exact: true })).toBeVisible();

  await page
    .locator('.objects-section')
    .getByRole('button', { name: 'Coordinate plane', exact: true })
    .click();
  const binding = page.getByLabel('Bound expression');
  await expect(binding).toHaveValue('quadratic');
  await binding.selectOption('');
  await expect(svg.locator('path')).toHaveCount(0);
  await binding.selectOption('quadratic');
  await expect(svg.locator('path')).toHaveCount(1);
});

test('shows compact coefficients in saved notation and after typed edits', async ({ page }) => {
  const project = demoProject();
  const expression = project.items.find((item) => item.id === 'quadratic');
  if (expression?.kind !== 'expression') throw new Error('Missing quadratic fixture');
  expression.expressions = [parse('4*x^2-5*x-12=0')];
  project.items = [expression];
  project.clips = [];
  project.links = [];
  await page.addInitScript(
    (saved) => localStorage.setItem('axiom.workspace.v1', saved),
    JSON.stringify(project),
  );
  await page.goto('/');

  const notation = page.getByTestId('object-quadratic').locator('svg text');
  const editor = page.locator('#expression-source');
  await expect(notation).toHaveText(['4', 'x', '2', '−', '5', 'x', '−', '12', '=', '0']);
  await expect(editor).toHaveValue('4x^2-5x-12=0');

  await editor.fill('4*x^2-5*x-12=0');
  await editor.press('Enter');
  await expect(editor).toHaveValue('4x^2-5x-12=0');
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeDisabled();

  await editor.fill('6*x^2-2x=0');
  await editor.press('Enter');
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeEnabled();
  await expect(editor).toHaveValue('6x^2-2x=0');
  await expect(notation).toHaveText(['6', 'x', '2', '−', '2', 'x', '=', '0']);
});

test('uses the playback settings popover at desktop and narrow widths', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Playback settings', exact: true });
  const settings = page.getByRole('region', { name: 'Playback settings' });
  await trigger.click();
  await expect(settings).toBeInViewport();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(settings.getByRole('button', { name: 'Whole workspace' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await settings.getByRole('button', { name: 'Active branch' }).click();
  await expect(settings.getByRole('button', { name: 'Active branch' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(settings.getByLabel('Playback mode')).toHaveCount(0);
  await settings.getByRole('checkbox', { name: 'Restart playback when settings change' }).check();
  await settings.getByRole('button', { name: '2×', exact: true }).click();
  await expect(settings.getByRole('button', { name: '2×', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(settings).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'Stop playback' }).click();

  await page.getByRole('button', { name: 'Quadratic function', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeDisabled();
  await trigger.click();
  await settings.getByRole('button', { name: 'Whole workspace' }).click();
  await expect(page.getByRole('button', { name: 'Play timeline' })).toBeEnabled();
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(settings).toHaveCount(0);

  await page.getByRole('button', { name: 'Collapse workspace panel' }).click();
  await page.getByRole('button', { name: 'Collapse inspector' }).click();
  await page.setViewportSize({ width: 390, height: 760 });
  await trigger.click();
  const box = await settings.boundingBox();
  expect(box).not.toBeNull();
  expect(required(box, 'Expected box').x).toBeGreaterThanOrEqual(0);
  expect(required(box, 'Expected box').x + required(box, 'Expected box').width).toBeLessThanOrEqual(390);
  expect(required(box, 'Expected box').y + required(box, 'Expected box').height).toBeLessThanOrEqual(
    760,
  );
  await settings.getByRole('button', { name: 'Close playback settings' }).click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('keeps the final 11-second ruler label inside the timeline viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1674, height: 850 });
  await page.goto('/');
  const ruler = page.locator('.track-ruler');
  const last = ruler.locator('span').last();
  await expect(last).toHaveText('11s');
  const label = required(await last.boundingBox(), 'Expected await last.boundingBox()');
  const viewport = required(
    await page.locator('.timeline-body').boundingBox(),
    "Expected await page.locator('.timeline-body').boundingBox()",
  );
  expect(label.x + label.width).toBeLessThanOrEqual(viewport.x + viewport.width - 8);
});

test('reports toolbar saves and storage failures with the inspector closed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Collapse inspector' }).click();
  const save = page.getByRole('button', { name: 'Save workspace' });
  const status = page.locator('.save-status');
  await save.click();
  await expect(status).toHaveText(/^Saved locally at /);
  expect(await page.evaluate(() => localStorage.getItem('axiom.workspace.v1'))).toBeTruthy();

  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Storage blocked', 'SecurityError');
    };
  });
  await save.click();
  await expect(status).toHaveText('Local save failed');
});
