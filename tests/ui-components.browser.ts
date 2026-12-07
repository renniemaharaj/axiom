import { expect, test } from '@playwright/test';

test('workspace files menu supports keyboard navigation and restores focus on dismissal', async ({
  page,
}) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Workspace files' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');

  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Open workspace file' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'Export workspace' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('button', { name: 'Load example workspace' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');

  await trigger.click();
  await page.getByRole('textbox', { name: 'Workspace name' }).click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('showcase exercises focus, unavailable actions, confirmation, and both themes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/_ui');
  await expect(page.getByRole('heading', { name: 'Component showcase' })).toBeVisible();

  const openDialog = page.getByRole('button', { name: 'Open dialog' });
  await openDialog.click();
  const dialog = page.getByRole('dialog', { name: 'Apply the example change?' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(openDialog).toBeFocused();

  const shift = page.getByRole('button', { name: 'Shift decimal left' });
  await shift.focus();
  await page.keyboard.press('ArrowRight');
  const unavailable = page.getByRole('button', { name: 'Normalize factors' });
  await expect(unavailable).toBeFocused();
  await expect(unavailable).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByRole('tooltip')).toContainText('Choose a partner first.');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Example action confirmed.')).toHaveCount(0);

  await openDialog.click();
  await dialog.getByRole('button', { name: 'Apply' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Example action confirmed.')).toBeVisible();

  await page.getByRole('button', { name: 'Use dark theme' }).click();
  await expect(page.getByRole('main')).toHaveClass(/dark/);
  const controls = page.getByRole('tab', { name: 'Controls' });
  await controls.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Typography' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('textbox', { name: 'Example expression' })).toBeVisible();
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: 'Reference help' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const reference = page.getByTestId('object-showcase-proof');
  await expect(reference.getByRole('img')).toBeVisible();
  await page.getByRole('button', { name: 'Hide help space' }).press('Enter');
  await expect(reference).toHaveCount(0);
  await page.getByRole('tab', { name: 'Reference help' }).press('ArrowLeft');
  await expect(page.getByRole('tab', { name: 'Canvas tile' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Right triangle', { exact: true })).toBeVisible();
  await expect(page.locator('[data-annotation="c"]')).toBeVisible();
  await page.getByRole('button', { name: 'Use light theme' }).click();
  await expect(page.getByRole('main')).not.toHaveClass(/dark/);
});
