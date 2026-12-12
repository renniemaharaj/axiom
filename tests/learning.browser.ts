import { expect, test, type Page } from '@playwright/test';
import { savedWorkspace } from './workspace-fixture';

const progression = (page: Page) => page.getByRole('region', { name: 'Mathematical Progression' });

async function openRecap(page: Page) {
  await page.goto('/');
  await progression(page).getByRole('button', { name: '1.6 Recap & knowledge test' }).click();
}

test('keeps review and assessments distinct on one canvas and restores submitted answers', async ({
  page,
}) => {
  await openRecap(page);
  const board = page.getByRole('region', { name: /Number foundations — Recap/ });
  await expect(board).toBeVisible();
  const modes = board.getByRole('tablist', { name: 'Learning modes' });
  const recap = modes.getByRole('tab', { name: 'Recap' });
  await expect(board.getByRole('heading', { name: 'Key ideas' })).toBeVisible();
  await expect(board.getByRole('button', { name: 'Check answer' })).toHaveCount(0);
  await expect(page.getByLabel('Properties inspector')).toBeVisible();
  await recap.press('ArrowRight');
  await expect(modes.getByRole('tab', { name: 'Practice' })).toBeFocused();
  await page.getByText('Hint and reference', { exact: true }).click();
  await expect(page.getByText('Move one place to the right.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Your answer' }).fill('4+4');
  await page.getByRole('textbox', { name: 'Your answer' }).press('Enter');
  await expect(page.getByText('Correct. The successor', { exact: false })).toBeVisible();

  await modes.getByRole('tab', { name: 'Practice' }).press('End');
  await expect(modes.getByRole('tab', { name: 'Knowledge test' })).toBeFocused();
  await page.getByRole('button', { name: '0', exact: true }).click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { name: 'Which of the following numbers is odd?' }),
  ).toBeFocused();
  await page.getByRole('button', { name: '37', exact: true }).click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText(/Correct. 37 is odd/)).toBeVisible();

  const saved = await savedWorkspace(page);
  const item = saved.referenceCanvases?.find(({ reference }) => reference === 'recap-numbers')?.project
    .items[0];
  expect(item).toMatchObject({
    kind: 'reference',
    assessment: { 'test-odd': { correct: true, response: { picks: ['37'] } } },
  });

  await page.reload();
  await modes.getByRole('tab', { name: 'Knowledge test' }).click();
  await expect(
    page.getByRole('heading', { name: 'What integer is three steps left of zero?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Previous', exact: true }).click();
  await expect(page.getByRole('button', { name: '37', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await modes.getByRole('tab', { name: 'Knowledge test' }).press('Home');
  await expect(recap).toBeFocused();
  await expect(page.getByRole('tablist', { name: 'Canvases' }).getByRole('tab')).toHaveCount(2);
  await expect(board.getByRole('heading', { name: 'Key ideas' })).toBeVisible();
});

test('opens radicals from a rendered symbol, restores trigger focus, and reuses the reference canvas', async ({
  page,
}) => {
  await page.goto('/');
  await progression(page)
    .getByRole('button', { name: /Number systems and properties/ })
    .click();
  await progression(page)
    .getByRole('button', { name: /3\.3 Irrational numbers/ })
    .click();
  await page.getByRole('tab', { name: 'Demonstration' }).click();
  const root = page.getByRole('button', { name: 'Explain Square root' });
  await root.press('Enter');
  await expect(page.getByRole('region', { name: 'Square root' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(root).toBeFocused();
  await root.press('Enter');
  await page.getByRole('button', { name: 'Open reference', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Roots and radicals' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByRole('tab', { name: 'Roots and radicals' })).toBeFocused();
  await page.getByRole('tab', { name: 'Irrational numbers' }).click();
  await root.click();
  await page.getByRole('button', { name: 'Open reference', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Roots and radicals' })).toHaveCount(1);
});

test('updates classification experiments from integer input and restores the chosen integer', async ({
  page,
}) => {
  await page.goto('/');
  await progression(page)
    .getByRole('button', { name: /1\.5 Even and odd numbers/ })
    .click();
  await page.getByRole('tab', { name: 'Experiment' }).click();
  const integer = page.getByRole('spinbutton', { name: 'Integer', exact: true });
  await expect(page.getByRole('img', { name: '7 objects grouped in pairs' })).toBeVisible();
  await integer.fill('-8');
  await integer.press('Tab');
  await expect(page.getByText(/4 complete pairs with none left over. -8 is even/)).toBeVisible();
  await page.reload();
  await page.getByRole('tab', { name: 'Experiment' }).click();
  await expect(integer).toHaveValue('-8');
  await expect(page.getByText(/4 complete pairs with none left over. -8 is even/)).toBeVisible();
});

test('steps through bounded factors and corrects direct entries at both limits', async ({ page }) => {
  await page.goto('/');
  const side = progression(page);
  await side.getByRole('button', { name: /Arithmetic foundations/ }).click();
  await side.getByRole('button', { name: /Factors and multiples/ }).click();
  await page.getByRole('tab', { name: 'Experiment' }).click();
  const field = page.getByRole('spinbutton', { name: 'Number of tiles' });
  const add = page.getByRole('button', { name: 'Increase Number of tiles' });
  const remove = page.getByRole('button', { name: 'Decrease Number of tiles' });
  await add.press('Enter');
  await expect(field).toHaveValue('13');
  await expect(page.getByRole('img', { name: '1 row of 13' })).toBeVisible();
  await field.fill('100');
  await field.press('Tab');
  await expect(field).toHaveValue('36');
  await expect(add).toBeDisabled();
  await field.fill('');
  await field.press('Tab');
  await expect(field).toHaveValue('36');
  await field.fill('1');
  await field.press('Tab');
  await expect(remove).toBeDisabled();
});

test('uses tile transformations and isolated solution histories inside a reference', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const side = progression(page);
  await side.getByRole('button', { name: /Arithmetic foundations/ }).click();
  await side.getByRole('button', { name: /Order of operations/ }).click();
  const demo = page.getByRole('tab', { name: 'Demonstration' });
  await demo.click();
  const pad = page.getByRole('region', { name: 'Worked expression' });
  const times = pad.getByRole('button', { name: 'Select ×', exact: true });
  await times.press('Enter');
  const execute = page.getByRole('button', { name: 'Execute operation', exact: true });
  await execute.press('Enter');
  await expect(pad.getByRole('button', { name: 'Select 12', exact: true })).toBeVisible();
  const counter = pad.getByRole('button', { name: 'Inspect solution history' });
  await expect(counter).toHaveText('2 / 2');
  await page.getByRole('tab', { name: 'Experiment' }).click();
  await expect(counter).toHaveCount(0);
  await demo.click();
  await expect(counter).toHaveText('2 / 2');
  await pad.getByRole('button', { name: 'Previous solution step' }).click();
  await expect(times).toBeVisible();
  await pad.getByRole('button', { name: 'Reset worked expression' }).click();
  await expect(counter).toHaveCount(0);
});

test('substitutes on a new branch without changing the starting comparison', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await progression(page)
    .getByRole('button', { name: /Arithmetic foundations/ })
    .click();
  await progression(page)
    .getByRole('button', { name: /Equality and inequality/ })
    .click();
  await page.getByRole('tab', { name: 'Experiment' }).click();
  const pad = page.getByRole('region', { name: 'Worked expression' });
  async function substitute(value: string, confirm: string) {
    await pad.getByRole('button', { name: 'Select x', exact: true }).click();
    const action = page.getByRole('button', { name: 'Substitute variable', exact: true });
    if (!(await action.count()))
      await page.getByRole('button', { name: 'More mathematical actions' }).click();
    await action.click();
    await page.getByLabel('Replacement expression').fill(value);
    await page.getByRole('button', { name: 'Preview', exact: true }).click();
    await page.getByRole('button', { name: confirm, exact: true }).click();
  }
  await substitute('-4', 'Apply transformation');
  await expect(pad).toContainText('True');
  await pad.getByRole('button', { name: 'Previous solution step' }).click();
  await substitute('0', 'Apply on new branch');
  await expect(pad).toContainText('False');
});

test('manually rewrites the subtraction example in the Inspector and restores its original step', async ({
  page,
}) => {
  await page.goto('/');
  const side = progression(page);
  await side.getByRole('button', { name: /Arithmetic foundations/ }).click();
  await side.getByRole('button', { name: /Mathematical symbols and notation/ }).click();
  await page.getByRole('tab', { name: 'Experiment' }).click();
  const pane = page.getByRole('complementary', { name: 'Properties inspector' });
  const source = pane.getByRole('textbox', { name: 'Expression', exact: true });
  const pad = page.getByRole('region', { name: 'Worked expression' });
  await expect(pad.getByRole('button', { name: 'Edit expression' })).toHaveCount(0);
  await expect(source).toHaveCount(0);
  await pane.getByRole('button', { name: 'Collapse inspector' }).click();
  await pad.getByRole('button', { name: 'Select 7', exact: true }).click();
  await expect(source).toHaveValue('7-(-3)');
  await source.fill('7+');
  await source.press('Enter');
  await expect(source).toHaveAttribute('aria-invalid', 'true');
  await source.press('Escape');
  await expect(source).toHaveValue('7-(-3)');
  await source.fill('7+3');
  await source.press('Enter');
  await expect(pane.getByRole('status')).toContainText('Verified');
  await expect(pad.getByRole('button', { name: 'Inspect solution history' })).toHaveText('2 / 2');
  await pad.getByRole('button', { name: 'Previous solution step' }).click();
  await expect(source).toHaveValue('7-(-3)');
  await page.getByRole('tab', { name: 'Theory' }).click();
  await expect(source).toHaveCount(0);
});

test('grades and locks a manually rewritten algebra answer', async ({ page }) => {
  await page.goto('/');
  const side = progression(page);
  await side.getByRole('button', { name: /4 Algebra/ }).click();
  await side.getByRole('button', { name: /4\.3 Recap/ }).click();
  await page.getByRole('tab', { name: 'Knowledge test', exact: true }).click();
  const editor = page
    .getByRole('complementary', { name: 'Properties inspector' })
    .getByRole('textbox', { name: 'Expression', exact: true });
  await page
    .getByRole('region', { name: 'Worked expression' })
    .getByRole('button', { name: 'Select x', exact: true })
    .press('Enter');
  await editor.fill('2x+6');
  await editor.press('Enter');
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText(/Correct\. The factor 2/)).toBeVisible();
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeFocused();
  await page.reload();
  await page.getByRole('tab', { name: 'Knowledge test', exact: true }).click();
  await page.getByRole('button', { name: 'Previous', exact: true }).click();
  await expect(page.getByRole('math', { name: '2x+6' })).toBeVisible();
});

test('navigates from recap rows and grouped concept rows', async ({ page }) => {
  await openRecap(page);
  const board = page.getByRole('region', { name: /Number foundations — Recap/ });
  await board.getByRole('button', { name: 'Zero and succession' }).press('Enter');
  const theory = page.getByRole('tabpanel', { name: 'Theory' });
  await theory.getByText('Prerequisites and related concepts', { exact: true }).click();

  const prerequisite = theory
    .getByRole('navigation', { name: 'For understanding the concept' })
    .getByRole('button', { name: 'What is a number?' });
  const related = theory
    .getByRole('navigation', { name: 'Related concepts', exact: true })
    .getByRole('button', { name: 'Addition and subtraction' });
  await expect(prerequisite).toContainText('A number can represent a quantity');
  await related.getByText('Addition combines quantities.', { exact: false }).click();
  await expect(page.getByRole('tab', { name: 'Addition and subtraction' })).toBeFocused();
});
