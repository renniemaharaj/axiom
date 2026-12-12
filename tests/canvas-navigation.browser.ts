import { expect, test, type Locator } from '@playwright/test';
import { required } from '../src/lib/invariant';

function transform(locator: Locator) {
  return locator.evaluate((element) => {
    const { a: zoom, e: x, f: y } = new DOMMatrix(getComputedStyle(element).transform);
    return { x, y, zoom };
  });
}

async function expectPan(
  viewport: Locator,
  initial: Awaited<ReturnType<typeof transform>>,
  dx: number,
  dy: number,
) {
  await expect(async () => {
    const current = await transform(viewport);
    expect(current.x).toBeCloseTo(initial.x + dx, 0);
    expect(current.y).toBeCloseTo(initial.y + dy, 0);
    expect(current.zoom).toBe(initial.zoom);
  }).toPass({ timeout: 5000 });
}

test('holds Ctrl to drag the canvas instead of a tile and restores the selected tool', async ({
  page,
}) => {
  await page.goto('/');
  const viewport = page.locator('.svelte-flow__viewport');
  const tile = page.locator('.svelte-flow__node[data-id="quadratic"]');
  const heading = tile.locator('.node-drag');
  const select = page.getByRole('button', { name: 'Select objects' });
  const pan = page.getByRole('button', { name: 'Pan canvas' });
  await expect(heading).toBeInViewport();
  await expect(select).toHaveAttribute('aria-pressed', 'true');
  const initialTile = await transform(tile);
  const dragHeading = async () => {
    const box = required(await heading.boundingBox(), 'Expected a tile heading');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 30, { steps: 5 });
    await page.mouse.up();
  };

  await page.keyboard.down('Control');
  await expect(pan).toHaveAttribute('aria-pressed', 'true');
  const initialView = await transform(viewport);
  await dragHeading();
  await expectPan(viewport, initialView, 60, 30);
  expect(await transform(tile)).toEqual(initialTile);

  await page.keyboard.up('Control');
  await expect(select).toHaveAttribute('aria-pressed', 'true');
  const pannedView = await transform(viewport);
  await dragHeading();
  await expect.poll(() => transform(tile)).not.toEqual(initialTile);
  expect(await transform(viewport)).toEqual(pannedView);

  await page.keyboard.down('Control');
  await expect(pan).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(select).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.up('Control');

  await pan.click();
  await expect(pan).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Control');
  await expect(pan).toHaveAttribute('aria-pressed', 'true');
});

test('pans with trackpad scrolling only while Ctrl is held', async ({ page }) => {
  await page.goto('/');
  const viewport = page.locator('.svelte-flow__viewport');
  const select = page.getByRole('button', { name: 'Select objects' });
  const pan = page.getByRole('button', { name: 'Pan canvas' });
  const heading = page.getByTestId('object-quadratic').locator('.node-drag');
  await heading.hover();
  await page.keyboard.down('Control');
  await expect(pan).toHaveAttribute('aria-pressed', 'true');
  const initial = await transform(viewport);
  await page.mouse.wheel(80, 60);
  await expectPan(viewport, initial, -40, -30);

  await page.keyboard.up('Control');
  await expect(select).toHaveAttribute('aria-pressed', 'true');
  await heading.hover();
  await page.mouse.wheel(0, 60);
  await expect.poll(async () => (await transform(viewport)).zoom).toBeLessThan(initial.zoom);
});
