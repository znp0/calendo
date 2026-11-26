import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const initialPassword = process.env.E2E_INITIAL_PASSWORD;
if (!initialPassword) {
  throw new Error('Run pnpm test:e2e to seed test accounts.');
}

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel('Work email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Dashboard', exact: true }),
  ).toBeVisible();
}

test('a member can sign in, change their password and sign out', async ({
  page,
  isMobile,
}, testInfo) => {
  const email = `member-${testInfo.project.name}-${testInfo.retry}@example.test`;
  const nextPassword = 'disposable changed browser password';

  await page.goto('/account');
  await expect(page).toHaveURL(/\/login$/u);
  await signIn(page, email, initialPassword);
  await expect(page.getByText('Welcome, Nguyễn An.')).toBeVisible();

  if (isMobile) {
    const trigger = page.getByRole('button', { name: 'Open navigation' });
    const menu = page.getByRole('dialog', { name: 'Navigation' });
    await trigger.click();
    await expect(menu).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
  }
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(
    navigation.getByRole('link', { name: 'Administration' }),
  ).toHaveCount(0);
  await navigation.getByRole('link', { name: 'Account', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Account', exact: true }),
  ).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();

  await page
    .getByLabel('Current password')
    .fill('disposable incorrect current password');
  await page.getByLabel('New password', { exact: true }).fill(nextPassword);
  await page.getByLabel('Confirm new password').fill(nextPassword);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(
    page.getByText('The current password is incorrect.'),
  ).toBeVisible();

  await page.getByLabel('Current password').fill(initialPassword);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status')).toContainText(
    'Password changed. Sign in with your new password.',
  );
  await signIn(page, email, nextPassword);

  await page.goto('/admin');
  await expect(
    page.getByRole('heading', { name: 'Administrator access required' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'User accounts' }),
  ).toHaveCount(0);

  if (isMobile) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
  }
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/u);
  await page.goto('/account');
  await expect(page).toHaveURL(/\/login$/u);
});

test('an admin can open the administration screen and is redirected when the session ends', async ({
  page,
  context,
  isMobile,
}) => {
  await page.goto('/login');
  await signIn(page, 'admin@example.test', initialPassword);

  if (isMobile) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
  }
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Administration' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Administration', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'User accounts' }),
  ).toBeVisible();
  await expect(page.getByText('7', { exact: true })).toBeVisible();

  await context.clearCookies({ name: 'calendo.sid' });
  await page.evaluate(() =>
    window.dispatchEvent(new Event('visibilitychange')),
  );
  await expect(page).toHaveURL(/\/login\?notice=expired$/u);
  await expect(page.getByRole('status')).toContainText(
    'Your session expired. Sign in to continue.',
  );
  await expect(
    page.getByRole('heading', { name: 'User accounts' }),
  ).toHaveCount(0);
});
