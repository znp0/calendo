import { randomUUID } from 'node:crypto';

import { expect, test } from '@playwright/test';

test.skip(
  process.env.PRESENTATION_REAL_DEMO !== '1',
  'Chỉ chạy khi Calendo với database kiểm thử riêng đã được chuẩn bị.',
);

test('đăng nhập, điều hướng và đặt phòng trong iframe Calendo thật', async ({
  page,
}, testInfo) => {
  const email = process.env.CALENDO_DEMO_EMAIL;
  const password = process.env.CALENDO_DEMO_PASSWORD;
  if (!email || !password) {
    throw new Error(
      'Cần CALENDO_DEMO_EMAIL và CALENDO_DEMO_PASSWORD của tài khoản kiểm thử.',
    );
  }
  const roomName = process.env.CALENDO_DEMO_ROOM ?? 'Phòng demo thuyết trình';
  const title = `Demo presentation ${randomUUID()}`;
  const daysAhead = testInfo.project.name === 'mobile' ? 31 : 30;
  const date = new Date(Date.now() + daysAhead * 86_400_000)
    .toISOString()
    .slice(0, 10);

  await page.goto('/#trai-nghiem');
  await page
    .getByRole('button', { name: 'Ứng dụng thật', exact: true })
    .click();
  const frame = page.frameLocator('iframe');
  await frame.getByLabel('Work email').fill(email);
  await frame.getByLabel('Password', { exact: true }).fill(password);
  await frame.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(
    frame.getByRole('heading', { name: 'Dashboard', exact: true }),
  ).toBeVisible();
  const mobileNavigation = frame.getByRole('button', {
    name: 'Open navigation',
  });
  if (await mobileNavigation.isVisible()) {
    await mobileNavigation.click();
  }
  await frame
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Rooms', exact: true })
    .click();
  await frame
    .getByRole('link', { name: `View details for ${roomName}`, exact: true })
    .click();
  const form = frame.getByRole('form', { name: 'Book room' });
  await form.getByLabel('Meeting title').fill(title);
  await form.getByLabel('Start date and time').fill(`${date}T09:00`);
  await form.getByLabel('End date and time').fill(`${date}T10:00`);
  const confirmation = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/v1/bookings') &&
      response.request().method() === 'POST',
  );
  await form
    .getByRole('button', { name: 'Confirm booking', exact: true })
    .click();
  const response = await confirmation;
  expect(response.status()).toBe(201);
  const booking: { id: string } = await response.json();
  const realUrl = await page.locator('iframe').getAttribute('src');
  if (!realUrl) {
    throw new Error('Không có URL ứng dụng thật.');
  }

  try {
    await expect(form.getByRole('status')).toContainText('Booking confirmed');
    await expect(form.getByRole('status')).toContainText(title);
    await expect(page.locator('.deck')).toHaveAttribute(
      'data-slide',
      'trai-nghiem',
    );
    await page.screenshot({
      path: testInfo.outputPath('real-calendo-iframe.png'),
      fullPage: true,
    });
  } finally {
    const tokenResponse = await page.request.get(
      new URL('/api/v1/auth/csrf', realUrl).href,
    );
    expect(tokenResponse.ok()).toBe(true);
    const token: { csrfToken: string } = await tokenResponse.json();
    const cancellation = await page.request.post(
      new URL(`/api/v1/bookings/${booking.id}/cancel`, realUrl).href,
      { headers: { 'X-CSRF-Token': token.csrfToken } },
    );
    expect(cancellation.status()).toBe(200);
  }
});
