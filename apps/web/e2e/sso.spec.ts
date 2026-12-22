import { expect, test } from '@playwright/test';

import { csrfHeaders, initialPassword, signIn } from './support/account';

test.describe('Keycloak single sign-on', () => {
  test.skip(
    process.env.E2E_SSO !== 'true',
    'Run pnpm test:sso to prepare disposable Keycloak.',
  );

  test('connects an identity and reuses the provider session across Calendo and the Account Console', async ({
    page,
    context,
  }, testInfo) => {
    const username = `member-${testInfo.project.name}-${testInfo.retry}`;
    const issuer = process.env.E2E_SSO_ISSUER!;
    const providerPassword = process.env.E2E_SSO_PASSWORD!;
    await page.goto('/login');
    await signIn(page, `${username}@example.test`, initialPassword);
    await page.goto('/account');
    const connect = page.getByRole('button', {
      name: 'Connect SSO',
      exact: true,
    });
    await connect.focus();
    await expect(connect).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(
      new RegExp(`${issuer}/protocol/openid-connect/auth`),
    );
    await page.getByRole('textbox', { name: /username|email/i }).fill(username);
    await page.getByLabel('Password', { exact: true }).fill(providerPassword);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/account\?notice=sso-connected$/);
    await expect(
      page.getByText('SSO connected. You can now use Sign in with SSO.'),
    ).toBeVisible();
    await expect(
      page.getByText(
        'SSO is connected. Your Calendo password also remains available.',
      ),
    ).toBeVisible();

    const consolePage = await context.newPage();
    await consolePage.goto(`${issuer}/account/`);
    const consoleSignIn = consolePage.getByRole('button', { name: /sign in/i });
    if (await consoleSignIn.isVisible()) {
      await consoleSignIn.click();
    }
    await expect(
      consolePage.getByText('Personal info', { exact: true }).first(),
    ).toBeVisible();
    await expect(consolePage.locator('input[type="password"]')).toHaveCount(0);
    await consolePage.close();

    const headers = await csrfHeaders(page.request);
    await expect(
      await page.request.post('/api/v1/auth/logout', { headers }),
    ).toBeOK();
    await page.goto('/login');
    await page
      .getByRole('button', { name: 'Sign in with SSO', exact: true })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Dashboard', exact: true }),
    ).toBeVisible();
    const me = await page.request.get('/api/v1/auth/me');
    expect(await me.json()).toMatchObject({
      email: `${username}@example.test`,
      role: 'MEMBER',
    });

    const signOutHeaders = await csrfHeaders(page.request);
    await expect(
      await page.request.post('/api/v1/auth/logout', {
        headers: signOutHeaders,
      }),
    ).toBeOK();
    await page.goto('/login');
    await signIn(page, `${username}@example.test`, initialPassword);
  });

  test('rejects an unconnected central identity and keeps password login available', async ({
    page,
  }) => {
    await page.goto('/login');
    await page
      .getByRole('button', { name: 'Sign in with SSO', exact: true })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`${process.env.E2E_SSO_ISSUER}/protocol/openid-connect/auth`),
    );
    await page
      .getByRole('textbox', { name: /username|email/i })
      .fill('unconnected');
    await page
      .getByLabel('Password', { exact: true })
      .fill(process.env.E2E_SSO_PASSWORD!);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/login\?notice=sso-unconnected$/);
    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: 'not connected to an active Calendo account' }),
    ).toBeVisible();
    await expect(page.getByLabel('Work email')).toBeVisible();
    expect((await page.request.get('/api/v1/auth/me')).status()).toBe(401);
  });
});
