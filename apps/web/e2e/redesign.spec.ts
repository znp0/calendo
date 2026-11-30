import { expect, test } from '@playwright/test';

import { openMainNavigation, useSignedInSession } from './support/account';
import { openRoomFilters } from './support/room-filters';

test('dashboard recovers failed meetings, handles empty results, and links to booking details', async ({
  page,
}, testInfo) => {
  await useSignedInSession(
    page.request,
    `member-${testInfo.project.name}-2@example.test`,
  );
  let failed = true;
  await page.route('**/api/v1/bookings?*', async (route) => {
    if (failed) {
      await route.fulfill({ status: 503, json: { message: 'Unavailable' } });
      return;
    }
    await route.fulfill({
      json: { items: [], total: 0, page: 1, pageSize: 3 },
    });
  });
  await page.goto('/');
  await expect(
    page.getByText('Could not load your meetings. Try again.'),
  ).toBeVisible();
  failed = false;
  await page.getByRole('button', { name: 'Try again', exact: true }).click();
  await expect(
    page.getByText('No upcoming meetings', { exact: true }),
  ).toBeVisible();
  await page.unroute('**/api/v1/bookings?*');
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Your next meetings' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: `Họp dự án ${testInfo.project.name}-2` }),
  ).toBeVisible();
  await expect(page.getByRole('main')).toContainText('(UTC+7)');
  await page.screenshot({
    path: testInfo.outputPath('dashboard.png'),
    fullPage: true,
  });
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Z Room 01', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Z Room 01', exact: true }),
  ).toBeVisible();
});

test('redesigned workspace stays within the viewport across its main screens', async ({
  page,
  isMobile,
}, testInfo) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/login');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light only');
  await expect(page.getByLabel('Work email')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
  await page.screenshot({
    path: testInfo.outputPath('login.png'),
    fullPage: true,
  });
  await useSignedInSession(
    page.request,
    `member-${testInfo.project.name}-2@example.test`,
  );
  for (const path of ['/rooms', '/calendar', '/bookings', '/account']) {
    await page.goto(path);
    await expect(
      page.getByRole('main').getByRole('heading', { level: 1 }),
    ).toBeVisible();
    if (path === '/calendar') {
      const view = page.getByRole('combobox', { name: 'Calendar view' });
      await expect(view).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      await view.hover();
      await expect(view).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      await view.press('Enter');
      await page
        .getByRole('option', { name: 'Day', exact: true })
        .press('Enter');
      await expect(view).toHaveText('Day');
      await expect(view).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    }
    if (path === '/rooms') {
      const filters = await openRoomFilters(page, isMobile);
      await expect(
        page.getByRole('checkbox', { name: 'Whiteboard', exact: true }),
      ).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      if (isMobile) {
        await page.keyboard.press('Escape');
      } else {
        await filters.getByRole('button', { name: /^More filters/u }).click();
      }
      await expect(
        page.getByRole('list', { name: 'Meeting rooms' }),
      ).toBeVisible();
      if (!isMobile) {
        await page.evaluate(() =>
          window.scrollTo(0, document.body.scrollHeight),
        );
        const sidebar = page.getByRole('complementary');
        await expect(
          sidebar.getByRole('link', { name: 'Calendo', exact: true }),
        ).toBeInViewport();
        await expect(
          sidebar.getByRole('button', { name: 'Sign out', exact: true }),
        ).toBeInViewport();
        await page.evaluate(() => window.scrollTo(0, 0));
      }
    }
    await expect
      .poll(() =>
        page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      )
      .toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`${path.slice(1)}.png`),
      fullPage: true,
    });
  }
  const navigation = await openMainNavigation(page, isMobile);
  await navigation.getByRole('link', { name: 'Calendar', exact: true }).click();
  await expect(page).toHaveURL(/\/calendar$/u);
  if (isMobile) {
    await expect(page.getByRole('dialog', { name: 'Navigation' })).toBeHidden();
  }
});
