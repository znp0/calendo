import { expect, test } from '@playwright/test';

test('loads the application and supports keyboard access without horizontal overflow', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page).toHaveTitle('Calendo | Meeting room booking');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'A shared space for your next meeting.',
  );
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(
    page.getByText('All schedules use Vietnam time (UTC+7).'),
  ).toBeVisible();

  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );

  expect(hasOverflow).toBe(false);
});

test('reaches the real API and documentation through the frontend origin', async ({
  page,
}) => {
  await page.goto('/');

  const result = await page.evaluate(async () => {
    const response = await fetch('/api/v1/health');

    return {
      status: response.status,
      body: await response.json(),
      requestId: response.headers.get('X-Request-Id'),
    };
  });

  expect(result.status).toBe(200);
  expect(result.body).toMatchObject({ status: 'ok', service: 'calendo-api' });
  expect(result.requestId).toBeTruthy();

  const invalid = await page.request.get('/api/v1/health?details=invalid');

  expect(invalid.status()).toBe(400);
  expect(await invalid.json()).toMatchObject({ code: 'VALIDATION_ERROR' });

  await page.goto('/api/docs/');
  await expect(
    page.getByRole('heading', { name: 'Calendo API', exact: false }),
  ).toBeVisible();
});
