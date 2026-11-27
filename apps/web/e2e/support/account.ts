import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

import { expect } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

const password = process.env.E2E_INITIAL_PASSWORD;
if (!password) {
  throw new Error('Run pnpm test:e2e to seed test accounts.');
}

export const initialPassword = password;

export async function submitSignIn(
  page: Page,
  email: string,
  password: string,
) {
  await page.getByLabel('Work email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

export async function signIn(page: Page, email: string, password: string) {
  await submitSignIn(page, email, password);
  await expect(
    page.getByRole('heading', { name: 'Dashboard', exact: true }),
  ).toBeVisible();
}

export async function csrfHeaders(request: APIRequestContext) {
  const response = await request.get('/api/v1/auth/csrf');
  await expect(response).toBeOK();
  const { csrfToken }: { csrfToken: string } = await response.json();

  return { 'X-CSRF-Token': csrfToken };
}

async function prepareSession(
  request: APIRequestContext,
  ...action: ['assign', string] | ['expire']
) {
  const headers = await csrfHeaders(request);
  await promisify(execFile)(
    process.execPath,
    [resolve('../api/scripts/prepare-browser-session.mjs'), ...action],
    { env: { ...process.env, E2E_SESSION_CSRF: headers['X-CSRF-Token'] } },
  );
}

export async function useSignedInSession(
  request: APIRequestContext,
  email: string,
) {
  await prepareSession(request, 'assign', email);
}

export async function expireSession(request: APIRequestContext) {
  await prepareSession(request, 'expire');
}

export async function openMainNavigation(page: Page, isMobile: boolean) {
  if (isMobile) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
  }
  return page.getByRole('navigation', { name: 'Main navigation' });
}
