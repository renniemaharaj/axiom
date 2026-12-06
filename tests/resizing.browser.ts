import { expect, test, type Locator, type Page } from '@playwright/test';
import { shapeIds } from '../src/lib/engine/geometry/definitions';
import { edgeResizeDirection } from '../src/lib/engine/geometry/visual-scale';
import { required } from '../src/lib/invariant';
import { parse } from '../src/lib/engine/mathematics/expression';
import { geometryItem } from '../src/lib/workspace/geometry';
import type { Project, WorkspaceItem } from '../src/lib/workspace/project';
import { expressionItem, savedWorkspace } from './workspace-fixture';

async function open(page: Page, items: WorkspaceItem[]) {
  const fixture: Project = { version: 1, name: 'Resize', items, links: [], clips: [] };
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript((project) => {
    if (!localStorage.getItem('axiom.workspace.v1')) {
      localStorage.setItem('axiom.workspace.v1', JSON.stringify(project));
    }
  }, fixture);
  await page.goto('/');
}

async function zoomTo(page: Page, direction?: 'in' | 'out') {
  if (direction) await page.getByRole('button', { name: 'Zoom ' + direction, exact: true }).click();
  await page.locator('.svelte-flow__viewport').evaluate(
    (element) =>
      new Promise<void>((resolve) => {
        let last = '';
        let settled = 0;
        function check() {
          const transform = element.style.transform;
          settled = transform === last ? settled + 1 : 0;
          last = transform;
          if (settled >= 4) resolve();
          else requestAnimationFrame(check);
        }
        requestAnimationFrame(check);
      }),
  );
}

async function size(locator: Locator) {
  return locator.evaluate((element) => {
    if (!(element instanceof HTMLElement)) throw new Error('Expected an HTML element');
    return { width: element.offsetWidth, height: element.offsetHeight };
  });
}

async function drag(
  page: Page,
  target: Locator,
  x: number,
  y: number,
  check?: () => Promise<void>,
  along = 0.5,
) {
  const box = required(await target.boundingBox(), 'Missing resize target');
  const start = { x: box.x + box.width * along, y: box.y + box.height / 2 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + x, start.y + y, { steps: 4 });
  await check?.();
  await page.mouse.up();
}

function readOutline(tile: Locator) {
  return tile.locator('.geometry-edge-hit').evaluateAll((paths) =>
    paths
      .filter((path) => path instanceof SVGPathElement)
      .map((path) => {
        const first = path.getPointAtLength(0);
        const last = path.getPointAtLength(path.getTotalLength());
        return { x: last.x - first.x, y: last.y - first.y };
      }),
  );
}

for (const [index, shape] of shapeIds.entries()) {
  test('resizes each ' + shape + ' edge without changing its mathematics', async ({ page }) => {
    const item = geometryItem(shape, 'sample', { x: 36, y: 54 });
    await open(page, [{ ...item, dimensions: { width: 420, height: 470 } }]);
    if (index % 2) await page.getByRole('button', { name: 'Use dark theme' }).click();
    const tile = page.getByTestId('object-sample');
    const paths = tile.locator('.geometry-edge-hit');
    await expect(paths.first()).toHaveAttribute('d', /^M/);
    await zoomTo(page, index % 3 === 1 ? 'out' : index % 3 === 2 ? 'in' : undefined);
    const original = await savedWorkspace(page);
    const originalOutput = await tile.locator('.measurements').innerText();
    const originalSize = await size(tile);
    const edges = await readOutline(tile);
    expect(edges.length).toBeGreaterThanOrEqual(3);
    let scale = 1;

    for (const [edgeIndex, priorEdge] of edges.entries()) {
      const path = paths.nth(edgeIndex);
      const handle = await path.evaluate((edge) => {
        if (!(edge instanceof SVGPathElement)) return;
        const matrix = edge.getScreenCTM();
        const view = edge.ownerSVGElement?.viewBox.baseVal;
        if (!matrix || !view) return;
        const length = edge.getTotalLength();
        const first = edge.getPointAtLength(0);
        const last = edge.getPointAtLength(length);
        const side = Math.hypot(last.x - first.x, last.y - first.y);
        const normal = { x: (first.y - last.y) / side, y: (last.x - first.x) / side };
        for (const lateral of [0, 3.5, -3.5, 5, -5]) {
          for (let offset = 0; offset <= 15; offset++) {
            for (const sign of [-1, 1]) {
              const local = edge.getPointAtLength(length * (0.5 + offset * sign * 0.03));
              const screen = new DOMPoint(
                local.x + normal.x * lateral,
                local.y + normal.y * lateral,
              ).matrixTransform(matrix);
              if (document.elementFromPoint(screen.x, screen.y) === edge) {
                return {
                  x: screen.x,
                  y: screen.y,
                  zoom: matrix.a,
                  radial: { x: local.x - view.width / 2, y: local.y - view.height / 2 },
                };
              }
            }
          }
        }
        return undefined;
      });

      const grip = required(handle, 'No accessible point on ' + shape + ' edge ' + edgeIndex);
      const direction = edgeResizeDirection(priorEdge, grip.radial, scale);
      const distance = (edgeIndex % 2 === 0 ? -10 : 10) * grip.zoom;
      await page.mouse.move(grip.x, grip.y);
      await expect(path).toHaveCSS('cursor', /resize/);
      await page.mouse.down();
      await page.mouse.move(grip.x + direction.x * distance, grip.y + direction.y * distance, {
        steps: 4,
      });
      await expect(path).toHaveAttribute('data-resizing', '');
      await expect(tile.locator('.geometry-edge-highlight').first()).toHaveCSS('opacity', '1');
      await page.mouse.up();
      const next = required(
        expressionItem(await savedWorkspace(page), 0).geometryScale,
        'Resize was not saved',
      );
      expect(next * (distance < 0 ? -1 : 1)).toBeGreaterThan(scale * (distance < 0 ? -1 : 1));
      scale = next;
    }

    const resized = await readOutline(tile);
    const first = required(edges[0], 'Missing original edge');
    const resizedFirst = required(resized[0], 'Missing resized edge');
    const ratio = Math.hypot(resizedFirst.x, resizedFirst.y) / Math.hypot(first.x, first.y);
    for (const [edgeIndex, edge] of edges.entries()) {
      expect(resized[edgeIndex]?.x).toBeCloseTo(edge.x * ratio, 2);
      expect(resized[edgeIndex]?.y).toBeCloseTo(edge.y * ratio, 2);
    }
    expect(await tile.locator('.measurements').innerText()).toEqual(originalOutput);
    expect(await size(tile)).toEqual(originalSize);
    expect(await savedWorkspace(page)).toEqual({
      ...original,
      items: [{ ...original.items[0], geometryScale: scale }],
    });
    await page.reload();
    await expect(paths.first()).toHaveAttribute('d', /^M/);
    expect(await readOutline(tile)).toEqual(resized);
  });
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 520, height: 780 },
]) {
  test('resizes and restores all three panes at ' + viewport.width + 'px', async ({ page }) => {
    await page.setViewportSize(viewport);
    const item = geometryItem('rectangle', 'sample', { x: 35, y: 55 });
    await open(page, [item]);
    async function openCompactPanels() {
      for (const name of ['Expand workspace panel', 'Expand inspector']) {
        const expand = page.getByRole('button', { name, exact: true });
        if (await expand.count()) await expand.click();
      }
    }

    await openCompactPanels();
    await zoomTo(page);
    const zoom = page.getByLabel('Zoom level');
    const initialZoom = await zoom.innerText();
    const canvasPosition = await page
      .locator('.svelte-flow__viewport')
      .evaluate((node) => node.style.transform);

    const panes = [
      {
        key: 'workspace',
        axis: 'width',
        dx: viewport.width > 590 ? 52 : 24,
        dy: 0,
        target: page.getByLabel('Workspace objects and tools'),
        collapse: 'Collapse workspace panel',
        expand: 'Expand workspace panel',
      },
      {
        key: 'inspector',
        axis: 'width',
        dx: -42,
        dy: 0,
        target: page.getByLabel('Properties inspector'),
        collapse: 'Collapse inspector',
        expand: 'Expand inspector',
      },
      {
        key: 'timeline',
        axis: 'height',
        dx: 0,
        dy: -54,
        target: page.getByLabel('Animation timeline'),
        collapse: 'Collapse timeline',
        expand: 'Expand timeline',
      },
    ] as const;
    const expected: number[] = [];
    for (const pane of panes) {
      const handle = page.getByRole('button', { name: 'Resize ' + pane.key + ' pane' });
      const initial = (await size(pane.target))[pane.axis];
      await expect(handle).toHaveCSS('cursor', pane.axis === 'width' ? 'ew-resize' : 'ns-resize');
      await expect(handle.locator('span')).toHaveCSS('opacity', '0');
      await drag(page, handle, pane.dx, pane.dy, async () => {
        await expect(handle).toHaveAttribute('data-resizing', '');
        await expect(handle.locator('span')).toHaveCSS('opacity', '1');
        await expect.poll(async () => (await size(pane.target))[pane.axis]).toBeGreaterThan(initial);
      });
      expected.push((await size(pane.target))[pane.axis]);
      await page.getByRole('button', { name: pane.collapse, exact: true }).click();
      await expect(handle).toHaveCount(0);
      await page.getByRole('button', { name: pane.expand, exact: true }).click();
      expect((await size(pane.target))[pane.axis]).toBe(expected.at(-1));
    }

    await expect(zoom).toHaveText(initialZoom);
    expect(await page.locator('.svelte-flow__viewport').evaluate((node) => node.style.transform)).toBe(
      canvasPosition,
    );
    expect((await savedWorkspace(page)).items[0]?.position).toEqual(item.position);
    await page.reload();
    await openCompactPanels();
    for (const [index, pane] of panes.entries()) {
      expect((await size(pane.target))[pane.axis]).toBe(expected[index]);
    }
  });
}

const tileTypes: WorkspaceItem[] = [
  {
    id: 'sample',
    kind: 'expression',
    name: 'Expression',
    expressions: [parse('(x^2+1)/2')],
    position: { x: 45, y: 55 },
  },
  geometryItem('rectangle', 'sample', { x: 45, y: 55 }),
  ...[
    'rectangle',
    'square',
    'plane',
    'graph',
    'fraction-bar',
    'fraction-circle',
    'circle',
    'number-line',
    'algebra-area',
    'blocks',
  ].map((kind): WorkspaceItem => ({
    id: 'sample',
    kind: 'spatial',
    name: kind,
    position: { x: 45, y: 55 },
    spec: { kind, parameters: {} },
  })),
];

for (const item of tileTypes) {
  test('resizes ' + item.kind + ' ' + item.name + ' from sides and corners', async ({ page }) => {
    await open(page, [item]);
    const tile = page.getByTestId('object-sample');
    await tile.locator('.card-heading').click();
    await zoomTo(page, 'out');
    const node = page.locator('.svelte-flow__node[data-id="sample"]');
    const widthHandle = node.locator('.tile-resize[data-direction="right"]');
    const heightHandle = node.locator('.tile-resize[data-direction="bottom"]');
    const corner = node.locator('.tile-resize[data-direction="top-left"]');
    const before = await size(tile);
    const formula = tile.locator('.formula-overlay svg, .notation svg').first();
    const glyphs = (await formula.count()) ? await formula.getAttribute('viewBox') : undefined;
    const outline = await readOutline(tile);

    await drag(page, widthHandle, 56, 0, async () => {
      await expect(widthHandle).toHaveAttribute('data-resizing', '');
    });
    const wider = await size(tile);
    expect(wider.width).toBeGreaterThan(before.width);
    expect(wider.height).toBe(before.height);
    await drag(
      page,
      heightHandle,
      0,
      35,
      async () => {
        await expect(heightHandle).toHaveAttribute('data-resizing', '');
      },
      0.75,
    );
    const taller = await size(tile);
    expect(taller.width).toBe(wider.width);
    expect(taller.height).toBeGreaterThan(wider.height);
    await drag(page, corner, -23, -21);
    const saved = required((await savedWorkspace(page)).items[0], 'Missing resized tile');
    expect(saved.position.x).toBeLessThan(item.position.x);
    expect(saved.position.y).toBeLessThan(item.position.y);
    if (glyphs) await expect(formula).toHaveAttribute('viewBox', glyphs);
    expect(await readOutline(tile)).toEqual(outline);
    await page.reload();
    await expect.poll(() => size(tile)).toEqual(saved.dimensions);
  });
}

test('cancels outline resizing without changing pan, selection, or the workspace', async ({ page }) => {
  const item = geometryItem('square', 'sample', { x: 36, y: 54 });
  await open(page, [item]);
  const tile = page.getByTestId('object-sample');
  const edge = tile.locator('.geometry-edge-hit').first();
  await expect(edge).toHaveAttribute('d', /^M/);
  await zoomTo(page, 'out');
  await page.getByRole('button', { name: 'Pan canvas', exact: true }).click();

  const original = await savedWorkspace(page);
  const selected = await tile.getAttribute('class');
  const originalOutline = await readOutline(tile);
  const viewport = page.locator('.svelte-flow__viewport');
  const transform = await viewport.evaluate((element) => element.style.transform);
  const start = await edge.evaluate((element) => {
    if (!(element instanceof SVGPathElement)) throw new Error('Missing square outline');
    const matrix = element.getScreenCTM();
    if (!matrix) throw new Error('Missing outline coordinates');
    const point = element.getPointAtLength(element.getTotalLength() * 0.25).matrixTransform(matrix);
    return { x: point.x, y: point.y };
  });

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x, start.y - 24, { steps: 4 });
  await expect(edge).toHaveAttribute('data-resizing', '');
  expect(await readOutline(tile)).not.toEqual(originalOutline);
  await page.keyboard.press('Escape');
  await page.mouse.up();

  await expect(edge).not.toHaveAttribute('data-resizing', '');
  expect(await readOutline(tile)).toEqual(originalOutline);
  expect(await tile.getAttribute('class')).toBe(selected);
  expect(await viewport.evaluate((element) => element.style.transform)).toBe(transform);
  expect(await savedWorkspace(page)).toEqual(original);
});
