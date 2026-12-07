import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { embedHtml, embedUrl } from '../src/lib/embed/host';
import { required } from '../src/lib/invariant';
import { completeEmbed, parabolaEmbed } from './embed-fixture';

const runtime = 'http://127.0.0.1:5180/embed';
let server: Server;
let external: string;
let snippet = '';
let fixture: string;

test.beforeAll(async () => {
  fixture = await readFile(new URL('./fixtures/embed.html', import.meta.url), 'utf8');
  server = createServer((request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (request.url === '/generated') {
      response.end(fixture.replace(/<!-- embed:start -->[\s\S]*<!-- embed:end -->/, () => snippet));
    } else {
      response.end(fixture.replaceAll('https://axiom.thewriterco.com/embed', runtime));
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('External test server has no port.');
  external = 'http://localhost:' + address.port;
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test('runs the portfolio parabola and pauses playback outside the iframe viewport', async ({ page }) => {
  await page.goto(external);
  const frame = page.frameLocator('iframe');
  const plane = frame.getByTestId('object-plane');
  await expect(plane.getByText('(2, -1)')).toBeVisible();
  await expect(plane.locator('[data-scene-id="curve"] path').first()).toBeVisible();
  await expect(frame.locator('.svelte-flow__edge')).toHaveCount(1);
  await expect(frame.getByRole('button', { name: 'Open in Axiom' })).toHaveCount(0);
  await expect(page.locator('iframe')).toHaveAttribute('data-axiom-status', 'ready');

  await frame.getByRole('button', { name: 'Play timeline' }).click();
  await expect(frame.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await page.evaluate(() => {
    const spacer = document.createElement('div');
    spacer.style.height = '200vh';
    document.body.prepend(spacer);
    window.scrollTo(0, 0);
  });
  await expect(frame.locator('.embed-root')).toHaveClass(/offscreen/);
  await expect(frame.getByRole('button', { name: 'Play timeline' })).toBeVisible();
  await page.locator('iframe').scrollIntoViewIfNeeded();
  await expect(frame.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
});

test('exports from the authoring dialog and initializes independent embeds on an external origin', async ({
  page,
}) => {
  const source = parabolaEmbed();
  await page.addInitScript((workspace) => {
    if (location.pathname === '/') localStorage.setItem('axiom.workspace.v1', JSON.stringify(workspace));
  }, source.workspace);
  await page.goto('/');
  await expect(page.getByTestId('object-plane').getByText('(2, -1)')).toBeVisible();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const exportButton = page.getByRole('button', { name: 'Export embed', exact: true });
  await exportButton.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Export embed' });
  await expect(dialog).toBeVisible();
  const script = dialog.getByLabel('Embed HTML output');
  await expect(script).toHaveValue(/^<iframe[\s\S]*<script>/);
  await dialog.getByRole('button', { name: 'Copy Embed HTML' }).click();
  await expect(dialog.getByRole('status').filter({ hasText: 'Embed HTML copied.' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await script.inputValue());
  const preview = dialog.frameLocator('iframe');
  await expect(preview.getByTestId('object-plane').getByText('(2, -1)')).toBeVisible();
  await dialog.getByRole('tab', { name: 'Interaction' }).press('ArrowRight');
  await expect(dialog.getByRole('tab', { name: 'Interface' })).toBeFocused();
  await dialog.getByRole('checkbox', { name: 'Inspector', exact: true }).check();
  await expect(preview.getByRole('complementary', { name: 'Properties inspector' })).toBeVisible();

  const copied = await dialog.getByLabel('Embed HTML output').inputValue();
  const readonly = parabolaEmbed();
  readonly.settings.presentation.theme = 'dark';
  snippet = copied + embedHtml(runtime, readonly, JSON.stringify(readonly));
  await dialog.getByRole('tab', { name: 'Embed URL' }).click();
  await expect(dialog.getByLabel('Embed URL output')).toHaveValue(/^http.*#workspace=/);
  await page.keyboard.press('Escape');
  await expect(exportButton).toBeFocused();
  await page.goto(external + '/generated');

  const interactive = page.frameLocator('iframe').nth(0);
  const locked = page.frameLocator('iframe').nth(1);
  await expect(interactive.getByTestId('object-plane').getByText('(2, -1)')).toBeVisible();
  await expect(locked.locator('.studio')).toHaveClass(/dark/);
  await expect(locked.getByTestId('object-plane').getByText('(2, -1)')).toBeVisible();
  await expect(locked.locator('.tile-resize')).toHaveCount(0);
  await expect(locked.locator('[data-symbol]')).toHaveCount(0);

  const editor = interactive.locator('#expression-source');
  await editor.fill('y=x^2+1');
  await editor.press('Enter');
  await expect(interactive.getByTestId('object-plane').getByText('(2, 5)')).toBeVisible();
  await expect(locked.getByTestId('object-plane').getByText('(2, -1)')).toBeVisible();

  await page.getByRole('heading', { name: 'Axiom embed integration' }).scrollIntoViewIfNeeded();
  const [tab] = await Promise.all([
    page.context().waitForEvent('page'),
    interactive.getByRole('button', { name: 'Open in Axiom' }).click(),
  ]);
  const existing = await tab.evaluate(() => localStorage.getItem('axiom.workspace.v1'));
  expect(JSON.parse(required(existing, 'Expected saved workspace'))).toEqual(source.workspace);
  await expect(tab.getByRole('dialog', { name: 'Open the embedded workspace?' })).toBeVisible();
  await tab.getByRole('button', { name: 'Replace workspace' }).click();
  await expect(tab.getByTestId('object-plane').getByText('(2, 5)')).toBeVisible();
});

test('loads fragment embeds in memory and reports malformed and unsupported instructions', async ({
  page,
}) => {
  const definition = parabolaEmbed();
  definition.settings.presentation.theme = 'system';
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(required(embedUrl(runtime, JSON.stringify(definition)), 'Expected fragment URL'));
  await expect(page.getByTestId('object-plane').getByText('(2, -1)')).toBeVisible();
  await expect(page.locator('.studio')).toHaveClass(/dark/);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('.studio')).not.toHaveClass(/dark/);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);

  await page.goto(runtime + '#workspace=%7B');
  await page.reload();
  await expect(page.getByRole('status')).toBeVisible();
  await expect(page.locator('.svelte-flow')).toHaveCount(0);

  snippet = embedHtml(runtime, definition, JSON.stringify({ ...definition, version: 99 }));
  await page.goto(external + '/generated');
  await expect(page.locator('iframe')).toHaveAttribute('data-axiom-status', 'error');
  await expect(
    page.frameLocator('iframe').getByText('Unsupported or invalid Axiom embed instructions.'),
  ).toBeVisible();
});

test('restores geometry, contextual help, linked references and timeline branches', async ({ page }) => {
  const definition = completeEmbed();
  definition.settings.interface.timeline = true;
  const authored = definition.workspace;
  const expression = authored.items.find((item) => item.id === 'branches');
  if (expression?.kind !== 'expression') throw new Error('Expected alternative solutions.');
  const branch = required(expression.derivation?.branches?.[1], 'Expected a playback branch.');
  definition.settings.playback.branch = { tile: expression.id, id: branch.id };
  definition.settings.playback.mode = 'parallel';
  snippet = embedHtml(runtime, definition, JSON.stringify(definition));
  await page.goto(external + '/generated');
  const frame = page.frameLocator('iframe');
  await expect(frame.getByTestId('object-triangle')).toContainText('Triangle');
  await expect(
    frame.locator('[data-help-owner="triangle"][data-reference="pythagoras-proof"]'),
  ).toBeVisible();
  await expect(frame.getByTestId('object-proof')).toContainText('Pythagoras');
  await expect(frame.getByRole('group', { name: 'Alternative solutions timeline stack' })).toBeVisible();
  await expect(frame.locator('.svelte-flow__node')).toHaveCount(authored.items.length);
  await expect(
    frame.getByTestId('object-branches').getByRole('button', { name: branch.name }),
  ).toHaveClass(/active/);
});

test('honors authored zoom and edits tile content while keeping the inspector panel hidden', async ({
  page,
}) => {
  const definition = parabolaEmbed();
  definition.settings.interaction.mode = 'interactive';
  definition.settings.interaction.move = false;
  definition.settings.presentation.background = 'transparent';
  definition.settings.presentation.viewport = 'authored';
  definition.workspace.viewport = { x: 375, y: 160, zoom: 0.65 };

  snippet = embedHtml(runtime, definition, JSON.stringify(definition));
  await page.goto(external + '/generated');
  const frame = page.frameLocator('iframe');
  const viewport = frame.locator('.svelte-flow__viewport');
  await expect
    .poll(() => viewport.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a))
    .toBeCloseTo(0.65);
  await expect(frame.locator('.canvas')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(frame.getByRole('complementary', { name: 'Properties inspector' })).toHaveCount(0);

  await frame.getByTestId('object-quadratic').locator('.node-title').dblclick();
  const editor = frame.getByRole('dialog', { name: 'Quadratic expression' });
  await expect(editor).toBeVisible();
  await editor.locator('#expression-source').fill('y=x^2+1');
  await editor.locator('#expression-source').press('Enter');
  await editor.getByRole('button', { name: 'Done' }).click();
  await expect(frame.getByTestId('object-plane').getByText('(2, 5)')).toBeVisible();
  await expect(frame.getByRole('complementary', { name: 'Properties inspector' })).toHaveCount(0);
});

test('refits a responsive iframe after resizing and keeps framing restricted to the embed route', async ({
  page,
  request,
  baseURL,
}) => {
  const definition = parabolaEmbed();
  snippet = embedHtml(runtime, definition, JSON.stringify(definition));
  await page.goto(external + '/generated');
  const frame = page.frameLocator('iframe');
  const viewport = frame.locator('.svelte-flow__viewport');
  const zoom = () =>
    viewport.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a);
  const plane = frame.getByTestId('object-plane');
  await expect(plane.getByText('(2, -1)')).toBeInViewport();
  const initial = await zoom();
  await page.locator('iframe').evaluate((iframe) => (iframe.style.width = '350px'));
  await expect.poll(zoom).toBeLessThan(initial);
  await expect(plane.getByText('(2, -1)')).toBeInViewport();

  const studioResponse = await request.get(required(baseURL, 'Expected a development origin'));
  expect(studioResponse.headers()['content-security-policy']).toBe("frame-ancestors 'none';");
  const embedResponse = await request.get(runtime);
  expect(embedResponse.headers()['content-security-policy']).toBe('frame-ancestors http: https:;');
});

test('starts visible autoplay at the configured position and loops at the end', async ({ page }) => {
  const definition = parabolaEmbed();
  definition.settings.playback.autoplay = 'visible';
  definition.settings.playback.initialTime = 2.75;
  definition.settings.playback.loop = true;
  definition.settings.playback.speed = 2;
  snippet = embedHtml(runtime, definition, JSON.stringify(definition));

  await page.goto(external + '/generated');
  const frame = page.frameLocator('iframe');
  await expect(frame.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await expect(frame.locator('.timecode')).toHaveText(/^0\.\d+s/);
  await frame.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(frame.getByRole('button', { name: 'Play timeline' })).toBeVisible();
});

test('shows the initial frame without autoplay when reduced motion is requested', async ({ page }) => {
  const definition = parabolaEmbed();
  definition.settings.playback.autoplay = 'visible';
  definition.settings.playback.loop = true;
  definition.settings.playback.initialTime = 0;
  snippet = embedHtml(runtime, definition, JSON.stringify(definition));

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(external + '/generated');
  const frame = page.frameLocator('iframe');
  const transport = frame.getByRole('button', { name: 'Play timeline', exact: true });
  await expect(frame.locator('.embed-root')).not.toHaveClass(/offscreen/);
  await expect(transport).toBeEnabled();
  await expect(frame.locator('.timecode')).toHaveText(/^0\.00s/);
  await transport.click();
  await expect(frame.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
});
