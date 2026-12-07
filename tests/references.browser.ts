import { expect, test, type Page } from '@playwright/test';
import { required } from '../src/lib/invariant';
import { geometryItem, recordGeometry } from '../src/lib/workspace/geometry';
import type { Project } from '../src/lib/workspace/project';
import { savedWorkspace } from './workspace-fixture';

async function open(page: Page, items: Project['items'] = []) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript((items) => {
    if (localStorage.getItem('axiom.workspace.v1')) return;
    localStorage.setItem(
      'axiom.workspace.v1',
      JSON.stringify({
        version: 1,
        name: 'Reference verification',
        items,
        clips: [],
        links: [],
      }),
    );
  }, items);
  await page.goto('/');
}

function triangle(id: string, x: number, sides: number[]) {
  let item = geometryItem('triangle', id, { x, y: 50 });
  item.name = id === 'right' ? 'Right triangle' : 'Acute triangle';
  for (const [index, key] of ['a', 'b', 'c'].entries()) {
    item = recordGeometry(
      item,
      required(item.derivation?.head, 'Triangle history required'),
      {
        kind: 'dimension-source',
        key,
        text: String(sides[index]),
      },
      id + '-' + key,
    );
  }
  return item;
}

test('help spaces follow their owners, preserve preferences, and pin reactive references', async ({
  page,
}) => {
  const right = triangle('right', 0, [3, 4, 5]);
  const acute = triangle('acute', 520, [4, 4, 5]);
  await open(page, [right, acute]);
  const initial = await savedWorkspace(page);
  const rightTile = page.getByTestId('object-right');
  const acuteTile = page.getByTestId('object-acute');
  const rightProof = page.locator('[data-help-owner="right"][data-reference="pythagoras-proof"]');
  const properties = page.locator('[data-help-owner="right"][data-reference="current-triangle"]');
  const inspector = page.getByRole('complementary', { name: 'Properties inspector' });

  await rightTile.getByRole('button', { name: 'Show help space' }).press('Enter');
  await expect(rightProof).toBeVisible();
  await acuteTile.getByRole('button', { name: 'Show help space' }).press('Space');
  await expect(
    page.locator('[data-help-owner="acute"][data-reference="current-triangle"]'),
  ).toBeVisible();
  await expect(page.locator('[data-help-owner="acute"][data-reference="pythagoras-proof"]')).toHaveCount(
    0,
  );
  await expect(page.locator('.svelte-flow__node')).toHaveCount(2);

  await page.getByRole('button', { name: 'Fit all objects' }).click();
  await expect(rightProof.getByRole('img')).toBeInViewport();
  const before = required(await properties.boundingBox(), 'Missing help card');
  const ownerBefore = required(await rightTile.boundingBox(), 'Missing parent');
  const drag = required(await rightTile.locator('.node-title').boundingBox(), 'Missing parent title');
  await page.mouse.move(drag.x + 10, drag.y + 8);
  await page.mouse.down();
  await page.mouse.move(drag.x - 17, drag.y + 23, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await savedWorkspace(page)).items[0]?.position.x).not.toBe(0);
  await expect
    .poll(async () => {
      const after = required(await properties.boundingBox(), 'Missing help card');
      const ownerAfter = required(await rightTile.boundingBox(), 'Missing parent');
      return Math.hypot(
        after.x - before.x - (ownerAfter.x - ownerBefore.x),
        after.y - before.y - (ownerAfter.y - ownerBefore.y),
      );
    })
    .toBeLessThan(2);

  await inspector
    .locator('summary')
    .filter({ hasText: /^\s*Help\s*$/ })
    .press('Enter');
  const proofCheckbox = inspector.getByRole('checkbox', { name: 'Geometric proof of Pythagoras' });
  await proofCheckbox.uncheck();
  await expect(rightProof).toHaveCount(0);
  await rightTile.getByRole('button', { name: 'Hide help space' }).press('Enter');
  await expect(properties).toHaveCount(0);
  await rightTile.getByRole('button', { name: 'Show help space' }).press('Enter');
  await expect(properties).toBeVisible();
  await expect(proofCheckbox).not.toBeChecked();
  await proofCheckbox.check();
  await expect(rightProof).toBeVisible();
  const nextProof = rightProof.getByRole('button', { name: 'Next proof step' });
  await nextProof.press('Enter');
  await expect(rightProof).toContainText('2 / 4');
  await rightProof.getByRole('button', { name: 'Previous proof step' }).press('Enter');
  await expect(rightProof).toContainText('1 / 4');

  const theorem = page.locator('[data-help-owner="right"][data-reference="pythagoras"]');
  await theorem.getByRole('button', { name: 'Pin linked reference' }).press('Enter');
  const pinned = required((await savedWorkspace(page)).items.at(-1), 'Missing pinned reference');
  expect(pinned).toMatchObject({ kind: 'reference', parentId: 'right', options: { a: 3, b: 4 } });
  const tile = page.getByTestId('object-' + pinned.id);
  await expect(tile.getByRole('table', { name: 'Square areas' })).toBeVisible();
  await tile.getByRole('button', { name: 'Detach reference from parent' }).press('Enter');
  await expect(tile.getByRole('spinbutton', { name: 'Perpendicular side a' })).toHaveValue('3');
  await expect(tile.locator('.svelte-flow__handle')).toHaveCount(0);

  const saved = await savedWorkspace(page);
  expect(saved.items.find((item) => item.id === 'right')).toMatchObject({
    ...initial.items.find((item) => item.id === 'right'),
    position: saved.items.find((item) => item.id === 'right')?.position,
    help: { enabled: true },
  });
  expect(saved.links).toEqual([]);
  await page.reload();
  await expect(rightProof).toBeVisible();
  await expect(tile.getByRole('spinbutton', { name: 'Perpendicular side b' })).toHaveValue('4');
});

test('uses keyboard navigation and persisted ranges in a standalone multiplication chart', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('searchbox', { name: 'Search references' }).fill('multiplication chart');
  await page.getByRole('button', { name: 'Multiplication chart', exact: true }).press('Enter');
  const presets = page.getByRole('toolbar', { name: 'Table size' });
  await presets.getByRole('button', { name: '5 × 5' }).click();
  await expect(
    page.getByRole('table', { name: 'Multiplication products' }).getByRole('row'),
  ).toHaveCount(6);
  await presets.getByRole('button', { name: '12 × 12' }).click();
  await expect(presets.getByRole('button', { name: '12 × 12' })).toHaveAttribute('aria-pressed', 'true');
  const settings = page.getByRole('button', { name: 'Custom multiplication ranges' });
  await settings.click();
  const first = page.getByRole('spinbutton', { name: 'First row' });
  await first.fill('3');
  await first.press('Tab');
  await page.keyboard.press('Escape');
  const cell = page.getByRole('button', { name: '3 times 1 equals 3', exact: true });
  await cell.focus();
  await cell.press('ArrowRight');
  const next = page.getByRole('button', { name: '3 times 2 equals 6', exact: true });
  await expect(next).toBeFocused();
  await next.press('Enter');
  await expect(next).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('checkbox', { name: 'Show rectangular array' }).check();
  await expect(page.getByRole('img', { name: '3 rows of 2 squares' })).toBeVisible();
  await page.reload();
  await settings.click();
  await expect(first).toHaveValue('3');
  await expect(next).toHaveAttribute('aria-pressed', 'true');
});

test('refreshes attached and linked references when a measured side changes', async ({ page }) => {
  const right = triangle('right', 0, [3, 4, 5]);
  right.help = { enabled: true, selected: { pythagoras: true } };
  await open(page, [
    right,
    {
      id: 'linked',
      kind: 'reference',
      reference: 'pythagoras',
      parentId: right.id,
      name: 'Linked theorem',
      position: { x: 525, y: 0 },
      dimensions: { width: 335, height: 425 },
    },
  ]);

  const parent = page.getByTestId('object-right');
  const linked = page.getByTestId('object-linked');
  const attached = page.locator('[data-help-owner="right"][data-reference="pythagoras"]');
  const edit = parent.getByRole('button', { name: 'Edit side c', exact: true });
  const input = page
    .getByRole('complementary', { name: 'Properties inspector' })
    .getByRole('textbox', { name: 'Side c', exact: true });

  await expect(linked.getByRole('table', { name: 'Square areas' })).toBeVisible();
  await edit.first().press('Enter');
  await input.fill('6');
  await input.press('Enter');
  await expect(attached).toContainText('rule this out');
  await expect(linked.getByRole('table', { name: 'Square areas' })).toHaveCount(0);
  await expect(
    page.locator('[data-help-owner="right"][data-reference="obtuse-triangle"]'),
  ).toBeVisible();
  await edit.first().press('Enter');
  await input.fill('5');
  await input.press('Enter');
  await expect(linked.getByRole('table', { name: 'Square areas' })).toBeVisible();
  await expect(attached.getByRole('img')).toBeVisible();
});

test('swaps the proof and bulk help icons in place after repeated keyboard activation', async ({
  page,
}) => {
  const item = triangle('right', 0, [3, 4, 5]);
  item.help = { enabled: true };
  await open(page, [item]);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  const proof = page.locator('[data-help-owner="right"][data-reference="pythagoras-proof"]');
  const playback = proof.getByRole('button', { name: /^(Play|Pause) proof$/ });
  for (const playing of [true, false, true, false]) {
    await playback.press('Enter');
    await expect(playback).toBeFocused();
    await expect(playback).toHaveAccessibleName(playing ? 'Pause proof' : 'Play proof');
    await expect(playback.locator('svg')).toHaveCount(1);
    await expect(playback.locator(playing ? '.lucide-pause' : '.lucide-play')).toHaveCount(1);
  }

  const inspector = page.getByRole('complementary', { name: 'Properties inspector' });
  await inspector
    .locator('summary')
    .filter({ hasText: /^\s*Help\s*$/ })
    .press('Enter');
  const toggle = inspector.getByRole('button', { name: /^(Enable|Disable) all applicable references$/ });
  await expect(toggle).toHaveAccessibleName('Enable all applicable references');
  await toggle.press('Enter');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAccessibleName('Disable all applicable references');
  await toggle.press('Enter');
  await expect(toggle).toHaveAccessibleName('Enable all applicable references');
  await expect(proof).toHaveCount(0);
  await toggle.press('Enter');
  await expect(toggle).toHaveAccessibleName('Disable all applicable references');
  await expect(toggle.locator('svg')).toHaveCount(1);
  await expect(proof).toBeVisible();
});

test('keeps surviving help cards mounted as timeline classifications change', async ({ page }) => {
  const right = triangle('right', 0, [3, 4, 5]);
  const item = recordGeometry(
    right,
    required(right.derivation?.head, 'Triangle history required'),
    { kind: 'dimension-source', key: 'c', text: '6' },
    'obtuse',
  );
  item.help = { enabled: true };
  await open(page, [item]);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  const card = (reference: string) =>
    page.locator(`[data-help-owner="right"][data-reference="${reference}"]`);
  const properties = card('current-triangle');
  const proof = card('pythagoras-proof');
  const obtuse = card('obtuse-triangle');
  const scrubber = page.getByRole('slider', { name: 'Scrub timeline' });
  const end = Number(await scrubber.getAttribute('max'));
  await scrubber.fill(String(end - 0.6));
  await expect(proof).toBeVisible();
  await expect(obtuse).toHaveCount(0);
  await expect(properties).toContainText('Right-angled');
  const originalCard = await properties.elementHandle();

  await page.getByRole('button', { name: 'Play timeline' }).click();
  await expect(obtuse).toBeVisible();
  await expect(proof).toHaveCount(0);
  await expect(properties).toContainText('Obtuse');
  expect(await properties.evaluate((element, original) => element === original, originalCard)).toBe(
    true,
  );

  await scrubber.fill(String(end - 0.6));
  await expect(proof).toBeVisible();
  await expect(obtuse).toHaveCount(0);
  await expect(properties).toContainText('Right-angled');
  expect(await properties.evaluate((element, original) => element === original, originalCard)).toBe(
    true,
  );
  await originalCard.dispose();
});

test('reveals and drives a temporary proof during triangle playback', async ({ page }) => {
  const start = triangle('right', 0, [3, 4, 5]);
  const item = recordGeometry(
    start,
    required(start.derivation?.head, 'Triangle history required'),
    { kind: 'triangle', settings: { explore: 'pythagoras' }, label: 'Explore Pythagoras' },
    'proof-step',
  );
  await open(page, [item]);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  const proof = page.locator('[data-help-owner="right"][data-reference="pythagoras-proof"]');
  const scrubber = page.getByRole('slider', { name: 'Scrub timeline' });
  await expect(proof).toHaveCount(0);
  const end = Number(await scrubber.getAttribute('max'));
  await scrubber.fill(String(end - 0.15));
  await expect(proof).toHaveAttribute('data-help-temporary', 'true');
  await expect(proof.getByRole('button', { name: 'Play proof', exact: true })).toBeDisabled();
  await expect(proof).toContainText('3 / 4');
  await scrubber.fill(String(end));
  await expect(proof).toHaveCount(0);
  expect((await savedWorkspace(page)).items[0]?.help).toBeUndefined();
});
