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
