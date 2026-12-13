import { expect, test } from '@playwright/test';

test('collapses all progression sections and reopens them individually', async ({ page }) => {
  await page.goto('/');
  const path = page.getByRole('region', { name: 'Mathematical Progression' });
  const numbers = path.getByRole('button', { name: /Number foundations/ });
  const language = path.getByRole('button', { name: /Mathematical language and notation/ });

  await expect(numbers).toHaveAttribute('aria-expanded', 'true');
  await language.click();
  await expect(language).toHaveAttribute('aria-expanded', 'true');
  await expect(path.getByRole('button', { name: 'Expand all' })).toHaveCount(0);

  await path.getByRole('button', { name: 'Collapse all' }).press('Enter');
  await expect(path.locator('button[aria-expanded="true"]')).toHaveCount(0);

  await language.press('Enter');
  await expect(language).toHaveAttribute('aria-expanded', 'true');
  await expect(numbers).toHaveAttribute('aria-expanded', 'false');
});

test('reads an expression without calculating and progressively reveals clues', async ({ page }) => {
  await page.goto('/');
  const path = page.getByRole('region', { name: 'Mathematical Progression' });
  await path.getByRole('button', { name: /Mathematical language and notation/ }).click();
  await path.getByRole('button', { name: /When notation changes meaning/ }).click();
  await expect(page.getByText(/If x is a scalar/)).toBeVisible();
  await path.getByRole('button', { name: /2\.5 Recap/ }).click();
  await page.getByRole('tab', { name: 'Practice' }).click();
  await page.getByText('Hint and reference', { exact: true }).press('Enter');
  const hint = page.getByText('Next hint', { exact: true });
  await hint.press('Enter');
  await expect(page.getByText(/Imagine a box/)).toBeVisible();
  await page.getByRole('button', { name: 'One third of the sum of a and b' }).click();
  await page.getByRole('button', { name: 'Check answer' }).click();
  await expect(page.getByText(/Correct. The entire numerator/)).toBeVisible();
});

test('selects a fraction using the keyboard and updates its bar', async ({ page }) => {
  await page.goto('/');
  const path = page.getByRole('region', { name: 'Mathematical Progression' });
  await path.getByRole('button', { name: /Fractions, decimals and percentages/ }).click();
  await path.getByRole('button', { name: /Decimal place value and arithmetic/ }).click();
  await page.getByRole('tab', { name: 'Experiment' }).click();
  const table = page.getByRole('table', { name: 'Fractions by numerator and denominator' });
  const first = table.getByRole('button', { name: 'Select 3 over 4' });
  await first.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(table.getByRole('button', { name: 'Select 3 over 5' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('img', { name: '3 of 5 equal parts shaded' })).toBeVisible();
});

test('changing a class count updates later totals and the cumulative curve', async ({ page }) => {
  await page.goto('/');
  const path = page.getByRole('region', { name: 'Mathematical Progression' });
  await path.getByRole('button', { name: /Statistics and probability/ }).click();
  await path.getByRole('button', { name: /Cumulative frequencies and percentiles/ }).click();
  await page.getByRole('tab', { name: 'Experiment' }).click();
  const times = page.getByRole('table', { name: 'Grouped journey times' });
  const plot = page.getByRole('img', { name: 'Cumulative journeys by upper time boundary' });
  await expect(plot).toBeVisible();
  const before = await plot.innerHTML();
  await page.getByRole('button', { name: 'Increase 10 to under 20 min' }).click();
  await expect(times.getByRole('row', { name: '10 to <20 7 11' })).toBeVisible();
  await expect(times.getByRole('row', { name: '20 to <40 6 17' })).toBeVisible();
  expect(await plot.innerHTML()).not.toBe(before);
});

test('carries a revealed prediction into the canvas and keeps the original experiment independent', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: /1\.5 Even and odd numbers/ }).click();
  await page.getByRole('tab', { name: 'Experiment' }).click();
  const panel = page.getByRole('region', { name: 'Predict and compare' });
  const field = panel.getByRole('spinbutton', { name: 'Starting count' });
  await field.fill('0');
  await field.press('Tab');
  await panel.getByRole('button', { name: 'Show the comparison' }).press('Enter');
  const result = panel.getByRole('img', { name: 'Number line marking 0 and 2' });
  await expect(result).toBeVisible();
  await expect(page.getByRole('spinbutton', { name: 'Integer', exact: true })).toHaveValue('7');
  await page.getByRole('button', { name: 'View on canvas' }).click();
  await expect(result).toBeVisible();
  const hide = panel.getByRole('button', { name: 'Hide the comparison' });
  await expect(hide).toHaveAttribute('aria-expanded', 'true');
  await hide.press('Space');
  await expect(panel.getByRole('button', { name: 'Show the comparison' })).toBeFocused();
  await expect(result).toHaveCount(0);
});

test('investigates a misconception, revisits the lesson and retries without grading the recap', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '1.6 Recap & knowledge test' }).click();
  await page.getByRole('tab', { name: 'Prepare' }).press('Enter');
  const wall = page.getByRole('region', { name: 'Knowledge gap wall: Position or distance?' });
  await wall.getByRole('button', { name: '-3', exact: true }).press('Enter');
  await expect(wall.getByRole('status')).toContainText('Distance ignores direction');
  await wall.getByRole('button', { name: /Revisit/ }).press('Enter');
  const tabs = page.getByRole('tablist', { name: 'Workspace tabs' });
  await expect(tabs.getByRole('tab', { name: 'The number line' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await tabs.getByRole('tab', { name: /Recap/ }).press('Enter');
  await wall.getByRole('button', { name: 'Try a related example' }).press('Enter');
  await expect(wall.getByRole('heading')).toBeFocused();
  await expect(wall.getByRole('status')).toHaveCount(0);
  await expect(wall.getByRole('img', { name: 'Number line marking -3 and -5' })).toBeVisible();
  await wall.getByRole('button', { name: '-3', exact: true }).press('Enter');
  await expect(wall.getByRole('status')).toContainText('farther right');
  await page.getByRole('button', { name: 'Try related practice' }).press('Enter');
  await expect(page.getByRole('tab', { name: 'Practice', exact: true })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'What is the successor of 7?' })).toBeVisible();
  await page.getByRole('tab', { name: 'Knowledge test', exact: true }).click();
  await expect(page.getByText('Question 1 of 5')).toBeVisible();
});
