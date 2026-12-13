import { expect, test, type Page } from '@playwright/test';
import { demoProject, type Project } from '../src/lib/workspace/project';
import { savedWorkspace } from './workspace-fixture';

const workspaceTabs = (page: Page) => page.getByRole('tablist', { name: 'Workspace tabs' });

async function openReference(page: Page, title: string) {
  await page.getByRole('searchbox', { name: 'Search references' }).fill(title);
  await page
    .getByLabel('Reference results')
    .getByRole('button', { name: title, exact: true })
    .press('Enter');
}

test('restores a legacy standalone lesson as a scrollable document and returns to the canvas with the keyboard', async ({
  page,
}) => {
  const title = 'Mathematical symbols and notation';
  const reference = 'notation';
  const saved: Project = {
    ...demoProject(),
    activeReferenceCanvas: reference,
    mainSelection: ['quadratic'],
    referenceCanvases: [
      {
        reference,
        project: {
          version: 1,
          name: title,
          items: [
            {
              kind: 'reference',
              id: 'saved-lesson',
              reference,
              name: title,
              position: { x: 40, y: 80 },
            },
          ],
          links: [],
          clips: [],
        },
      },
    ],
  };
  await page.setViewportSize({ width: 390, height: 540 });
  await page.addInitScript((project) => {
    if (!localStorage.getItem('axiom.workspace.v1'))
      localStorage.setItem('axiom.workspace.v1', JSON.stringify(project));
  }, saved);
  await page.goto('/');

  const documentTab = workspaceTabs(page).getByRole('tab', { name: title });
  const panel = page.getByRole('tabpanel', { name: title, exact: true });
  await expect(documentTab).toHaveAttribute('aria-selected', 'true');
  await expect(panel.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Scrub timeline' })).toHaveCount(0);
  await expect(panel.locator('.svelte-flow')).toHaveCount(0);
  expect(await panel.evaluate((element) => element.scrollWidth)).toBe(
    await panel.evaluate((element) => element.clientWidth),
  );

  await panel.focus();
  await panel.press('Space');
  await expect.poll(() => panel.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  const main = workspaceTabs(page).getByRole('tab', { name: /Canvas 1/ });
  await documentTab.press('Home');
  await expect(main).toBeFocused();
  await expect(page.getByTestId('object-quadratic')).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Scrub timeline' })).toHaveCount(1);
  await main.press('End');
  await expect(documentTab).toBeFocused();
  await expect.poll(() => panel.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  expect((await savedWorkspace(page)).referenceCanvases?.[0]?.project.items[0]).toMatchObject({
    id: 'saved-lesson',
  });
});

test('keeps a workpad and reference identity when switching hosts, then allows canvas composition', async ({
  page,
}) => {
  const title = 'Mathematical symbols and notation';
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await openReference(page, title);
  const tab = workspaceTabs(page).getByRole('tab', { name: title });
  const article = page.getByRole('article', { name: title });
  await expect(tab).toBeFocused();
  await article.getByRole('tab', { name: 'Experiment' }).click();
  const pad = page.getByRole('region', { name: 'Worked expression' });
  await pad.getByRole('button', { name: 'Select 7', exact: true }).click();
  const editor = page.getByRole('textbox', { name: 'Expression', exact: true });
  await editor.fill('7+3');
  await editor.press('Enter');
  const history = pad.getByRole('button', { name: 'Inspect solution history' });
  await expect(history).toHaveText('2 / 2');
  const initial = (await savedWorkspace(page)).referenceCanvases?.[0];
  expect(initial?.presentation).toBe('document');

  const canvas = page.getByRole('tabpanel', { name: title, exact: true });
  const tile = canvas.getByTestId('object-' + initial?.project.items[0]?.id);
  await article.getByRole('button', { name: 'View on canvas' }).press('Enter');
  await expect(tab).toBeFocused();
  await expect(tile).toBeVisible();
  await expect(history).toHaveText('2 / 2');
  await page.getByRole('button', { name: 'Read as document' }).press('Enter');
  await expect(tab).toBeFocused();
  await expect(article).toBeVisible();
  await expect(history).toHaveText('2 / 2');
  await expect(tile).toHaveCount(0);

  await article.getByRole('button', { name: 'View on canvas' }).click();
  await page.getByRole('button', { name: 'Create Number line', exact: true }).click();
  await expect(canvas.locator('.svelte-flow__node')).toHaveCount(2);
  const composed = (await savedWorkspace(page)).referenceCanvases?.[0];
  expect(composed?.presentation).toBe('canvas');
  expect(composed?.project.items).toEqual([
    initial?.project.items[0],
    expect.objectContaining({ kind: 'spatial' }),
  ]);
  await page.reload();
  await expect(tile).toBeVisible();
  await expect(canvas.locator('.svelte-flow__node')).toHaveCount(2);
  await expect(article).toHaveCount(0);
});
