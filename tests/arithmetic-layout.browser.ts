import { required } from '../src/lib/invariant';
import { expect, test, type Page } from '@playwright/test';
import { parse } from '../src/lib/engine/mathematics/expression';
import { rewrite } from '../src/lib/engine/transformations/transform';
import { beginDerivation, legacyChange, recordStep } from '../src/lib/workspace/derivations';
import type { ExpressionItem, Project, SpatialItem } from '../src/lib/workspace/project';

function math(id: string, source: string, x: number, y: number): ExpressionItem {
  return { id, kind: 'expression', name: id, position: { x, y }, expressions: [parse(source, id)] };
}

function blocks(id: string, x: number, y: number): SpatialItem {
  return {
    id,
    kind: 'spatial',
    name: id,
    position: { x, y },
    dimensions: { width: 390, height: 180 },
    spec: { kind: 'blocks', parameters: {} },
  };
}

async function open(page: Page, items: Project['items'], links: Project['links']) {
  const project: Project = { version: 1, name: 'Responsive arithmetic', clips: [], items, links };
  await page.addInitScript((project) => {
    if (!localStorage.getItem('axiom.workspace.v1'))
      localStorage.setItem('axiom.workspace.v1', JSON.stringify(project));
  }, project);
  await page.goto('/');
  await expect(page.locator('.svelte-flow__node')).toHaveCount(items.length);
}

function tile(page: Page, id: string) {
  return page.getByTestId('object-' + id);
}

async function surface(page: Page, id: string) {
  return tile(page, id)
    .locator('.arithmetic-view')
    .evaluate((element) => {
      const svg = element.querySelector('svg');
      if (!svg) throw new Error('Expected a rendered SVG scene.');
      const viewBox = svg.viewBox.baseVal;
      return {
        width: element.clientWidth,
        height: element.clientHeight,
        diagramWidth: viewBox.width,
        diagramHeight: viewBox.height,
        blocks: Array.from(svg.querySelectorAll('rect.geometry'), (rect) => ({
          x: Number(rect.getAttribute('x')),
          y: Number(rect.getAttribute('y')),
          width: Number(rect.getAttribute('width')),
        })),
      };
    });
}

test('fits the measured content body during a pointer resize and keeps the layout independent of canvas zoom', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(
    page,
    [
      math('Eight', '8', 10, 35),
      math('Product', '2*2*2', 10, 245),
      blocks('Quantity', 410, 35),
      blocks('Layers', 410, 245),
    ],
    [
      {
        id: 'value',
        source: 'Eight',
        target: 'Quantity',
        sourceHandle: 'branch:main',
        targetHandle: 'input:value',
      },
      {
        id: 'structure',
        source: 'Product',
        target: 'Layers',
        sourceHandle: 'structure',
        targetHandle: 'input:structure',
      },
    ],
  );

  const board = tile(page, 'Quantity');
  await expect(board.locator('rect.geometry')).toHaveCount(8);
  await expect(tile(page, 'Layers').locator('rect.geometry')).toHaveCount(8);
  await expect
    .poll(async () => {
      const area = await surface(page, 'Quantity');
      return [area.diagramWidth - area.width, area.diagramHeight - area.height];
    })
    .toEqual([0, 0]);
  const before = await surface(page, 'Quantity');
  const originalWidth = required(await board.boundingBox(), 'Expected await board.boundingBox()').width;

  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await expect
    .poll(async () => {
      const area = await board.boundingBox();
      return area?.width;
    })
    .toBeGreaterThan(390);
  expect(await surface(page, 'Quantity')).toEqual(before);
  await page.getByRole('button', { name: 'Fit all objects' }).click();
  await expect
    .poll(async () => required(await board.boundingBox(), 'Expected await board.boundingBox()').width)
    .toBeCloseTo(originalWidth, 0);

  await page.getByRole('button', { name: 'Quantity', exact: true }).click();
  const corner = page.getByRole('button', { name: 'Resize Quantity Tile' });
  await corner.hover();
  const bounds = required(await corner.boundingBox(), 'Expected await corner.boundingBox()');
  await page.mouse.down();
  await page.mouse.move(bounds.x - 125, bounds.y + 134, { steps: 12 });
  await page.mouse.up();

  await expect
    .poll(async () => {
      const area = await surface(page, 'Quantity');
      return [area.diagramWidth - area.width, area.diagramHeight - area.height];
    })
    .toEqual([0, 0]);
  await expect.poll(async () => (await surface(page, 'Quantity')).width).toBeLessThan(before.width);
  const after = await surface(page, 'Quantity');
  expect(after.width).toBeLessThan(before.width);
  expect(after.height).toBeGreaterThan(before.height);
  expect(after.blocks).toHaveLength(8);
  expect(new Set(after.blocks.map((block) => block.y)).size).toBeGreaterThan(
    new Set(before.blocks.map((block) => block.y)).size,
  );
});

test('reports the wired signal and branch changes, and adds a value without disturbing the structure', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const expression = math('Source', '2*2', 15, 60);
  const before = required(expression.expressions[0], 'Expected expression.expressions[0]');
  const change = (source: string) =>
    legacyChange(rewrite(before, parse(source), 'Edit expression'), 'edit', true);
  const main = recordStep(beginDerivation([before]), 'original', 'main-tip', [
    { line: 0, change: change('2*2*2') },
  ]);
  const history = recordStep(main, 'original', 'other', [{ line: 0, change: change('2+2+2') }]);
  await open(
    page,
    [
      {
        ...expression,
        derivation: history,
        expressions: required(history.steps.at(-1), 'Expected history.steps.at(-1').expressions,
      },
      blocks('Diagram', 425, 50),
    ],
    [
      {
        id: 'structure',
        source: 'Source',
        target: 'Diagram',
        sourceHandle: 'structure',
        targetHandle: 'input:structure',
      },
    ],
  );

  const source = tile(page, 'Source');
  const diagram = tile(page, 'Diagram');
  await expect(diagram.locator('[data-scene-id*=":total:value:notation:"] text')).toHaveText('6');
  await source.getByRole('button', { name: 'Main', exact: true }).click();
  await expect(diagram.locator('[data-scene-id*=":total:value:notation:"] text')).toHaveText('8');
  await page.getByRole('button', { name: 'Go to start' }).click();
  await expect(diagram.locator('[data-scene-id*=":total:value:notation:"] text')).toHaveText('4');
  await page.getByRole('button', { name: 'Go to end' }).click();
  await expect(diagram.locator('[data-scene-id*=":total:value:notation:"] text')).toHaveText('8');

  await page.getByRole('button', { name: 'Diagram', exact: true }).click();
  const inspector = page.getByRole('complementary', { name: 'Properties inspector' });
  await expect(inspector.getByText('Whole structure', { exact: true })).toBeVisible();
  await expect(inspector.getByText('Unbound', { exact: true })).toHaveCount(0);
  await expect(diagram.locator('footer')).toHaveText(/Source · Whole structure/);
  await inspector.getByLabel('Add resolved value').selectOption('Source');
  await expect(inspector.getByText('Resolved value', { exact: true })).toBeVisible();
  await expect(diagram.locator('rect.geometry')).toHaveCount(16);
  await inspector.getByRole('button', { name: 'Disconnect Resolved value from Source' }).click();
  await expect(diagram.locator('rect.geometry')).toHaveCount(8);

  await page.getByRole('button', { name: 'Source', exact: true }).click();
  const editor = page.getByRole('textbox', { name: 'Expression', exact: true });
  await editor.fill('2+x');
  await editor.press('Enter');
  await expect(diagram.getByText('Awaiting value for x')).toBeVisible();
  await page.getByRole('button', { name: 'Diagram', exact: true }).click();
  await expect(inspector.getByText('Whole structure · Missing x', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(page.locator('.studio')).toHaveClass(/dark/);
  await expect(diagram.getByText('Awaiting value for x')).toBeVisible();
});

test('turns symbolic squares into equal-scale arrays as bindings change and restores the symbols on disconnect', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(
    page,
    [
      math('Source X', 'x=2', 0, 0),
      math('Source Y', 'y=1', 0, 195),
      math('Formula', '4x^2', 395, 80),
      blocks('Board', 800, 65),
    ],
    [
      {
        id: 'structure',
        source: 'Formula',
        target: 'Board',
        sourceHandle: 'structure',
        targetHandle: 'input:structure',
      },
    ],
  );

  const board = tile(page, 'Board');
  const symbolic = board.locator('[data-scene-id$=":symbol"] rect');
  const status = board.locator('[data-scene-id="arithmetic-status"] text');
  const geometry = board.locator('rect.geometry');
  const powerGroups = board.locator('[data-scene-id$=":power-group"]');
  const result = board.locator('[data-scene-id*=":total:value:notation:"] text');
  const node = (id: string) => page.locator('.svelte-flow__node[data-id="' + id + '"]');

  async function wire(source: string) {
    await node(source)
      .locator('[data-handleid="branch:main"]')
      .dragTo(node('Formula').locator('[data-state="available"]'));
  }

  async function edit(id: string, source: string) {
    await page.locator('.objects-section').getByRole('button', { name: id, exact: true }).click();
    const editor = page.getByRole('textbox', { name: 'Expression', exact: true });
    await editor.fill(source);
    await editor.press('Enter');
  }

  await expect(symbolic).toHaveCount(4);
  await expect(status).toHaveText('Awaiting value for x');
  await expect(status).toHaveAttribute('font-size', '11');
  const glyphs = await board
    .locator('[data-scene-id*=":symbol:label:notation:"] text')
    .evaluateAll((elements) =>
      elements.slice(0, 2).map((element) => ({
        text: element.textContent,
        y: Number(element.getAttribute('y')),
        size: Number(element.getAttribute('font-size')),
      })),
    );
  expect(glyphs.map((glyph) => glyph.text)).toEqual(['x', '2']);
  expect(required(glyphs[1], 'Expected glyphs[1]').y).toBeLessThan(
    required(glyphs[0], 'Expected glyphs[0]').y,
  );
  expect(required(glyphs[1], 'Expected glyphs[1]').size).toBeLessThan(
    required(glyphs[0], 'Expected glyphs[0]').size,
  );

  const keys = await powerGroups.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('data-scene-id')),
  );
  await wire('Source X');
  await expect(geometry).toHaveCount(16);
  await expect(result).toHaveText('16');
  await expect(status).toHaveCount(0);
  expect(
    await powerGroups.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-scene-id')),
    ),
  ).toEqual(keys);

  await edit('Source X', 'x=3');
  await expect(geometry).toHaveCount(36);
  await expect(result).toHaveText('36');
  await page.getByRole('button', { name: 'Go to start' }).click();
  await expect(result).toHaveText('16');
  await page.getByRole('button', { name: 'Go to end' }).click();
  await expect(result).toHaveText('36');

  await edit('Formula', '4x^2-2y^2');
  await expect(status).toHaveText('Awaiting value for y');
  await wire('Source Y');
  await edit('Source X', 'x=2');
  await expect(geometry).toHaveCount(18);
  await expect(result).toHaveText('14');
  await expect(powerGroups).toHaveCount(6);
  const fills = await geometry.evaluateAll((elements) =>
    elements.map((element) => ({
      width: element.getAttribute('width'),
      stroke: element.getAttribute('stroke'),
    })),
  );
  expect(new Set(fills.map((unit) => unit.width)).size).toBe(1);
  expect(fills.filter((unit) => unit.stroke === 'var(--scene-negative)')).toHaveLength(2);

  await page.getByRole('button', { name: 'Formula', exact: true }).click();
  await page.getByRole('button', { name: 'Disconnect signal · Binding for x' }).click();
  await expect(symbolic).toHaveCount(4);
  await expect(geometry).toHaveCount(6);
  await expect(status).toHaveText('Awaiting value for x');
  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(page.locator('.studio')).toHaveClass(/dark/);
  await expect(status).toHaveCSS('font-family', /Inter/);
  await expect(board.locator('svg text').filter({ hasText: /\^/ })).toHaveCount(0);
});
