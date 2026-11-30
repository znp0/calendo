import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import { openRoomFilters } from './room-filters';

export async function exerciseRoomDiscovery(page: Page, isMobile: boolean) {
  const room = 'Phòng họp Nguyễn Huệ';

  await page.route(
    /\/api\/v1\/rooms\?(?=.*pageSize=12)/u,
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  if (isMobile) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
  }
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Rooms' })
    .click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText(
    'Could not load rooms.',
  );
  await page.getByRole('button', { name: 'Try again' }).click();
  const pagination = page.getByRole('navigation', {
    name: 'Room result pages',
  });
  await pagination.getByRole('link', { name: 'Next' }).click();
  await expect(page).toHaveURL(/\/rooms\?page=2$/u);
  await expect(pagination).toContainText('Page 2 of');

  const search = page.getByRole('search', { name: 'Find meeting rooms' });
  await search.getByLabel('Room name').fill('Nguyễn Huệ');
  let filters = await openRoomFilters(page, isMobile);
  await filters.getByLabel('Floor').fill('tầng 5');
  await filters.getByLabel('Minimum capacity').fill('0');
  const amenities = filters.getByRole('group', {
    name: 'Amenities',
    exact: true,
  });
  for (const amenity of ['Whiteboard', 'Camera, microphone']) {
    await amenities
      .getByRole('checkbox', { name: amenity, exact: true })
      .check();
  }
  await filters
    .getByRole('searchbox', { name: 'Search amenities' })
    .fill('Camera');
  await expect(
    amenities.getByRole('checkbox', { name: 'Whiteboard', exact: true }),
  ).toHaveCount(0);
  await expect(
    amenities.getByRole('checkbox', {
      name: 'Camera, microphone',
      exact: true,
    }),
  ).toBeChecked();
  await filters.getByRole('searchbox', { name: 'Search amenities' }).clear();
  await filters.getByRole('button', { name: 'Search rooms' }).click();
  await expect(filters.getByLabel('Minimum capacity')).toBeFocused();
  await expect(filters.getByRole('alert')).toContainText(
    'Enter a whole number from 1',
  );

  await expect(
    filters.getByRole('checkbox', { name: 'Whiteboard', exact: true }),
  ).toBeChecked();
  await expect(
    filters.getByRole('checkbox', {
      name: 'Camera, microphone',
      exact: true,
    }),
  ).toBeChecked();
  await filters.getByLabel('Minimum capacity').fill('8');
  await filters.getByRole('button', { name: 'Search rooms' }).click();
  const results = page.getByRole('list', { name: 'Meeting rooms' });
  const details = results.getByRole('link', {
    name: `View details for ${room}`,
    exact: true,
  });
  await expect(details).toBeVisible();
  await expect(results.getByRole('heading', { level: 2 })).toHaveCount(1);
  const params = new URL(page.url()).searchParams;
  expect(params.get('name')).toBe('Nguyễn Huệ');
  expect(params.get('location')).toBe('tầng 5');
  expect(params.get('minCapacity')).toBe('8');
  expect(params.getAll('amenities')).toEqual([
    'Whiteboard',
    'Camera, microphone',
  ]);
  expect(params.has('page')).toBe(false);

  await page.reload();
  await expect(search.getByLabel('Room name')).toHaveValue('Nguyễn Huệ');
  filters = await openRoomFilters(page, isMobile);
  await expect(filters.getByLabel('Floor')).toHaveValue('tầng 5');
  await expect(filters.getByLabel('Minimum capacity')).toHaveValue('8');
  await expect(
    filters.getByRole('checkbox', { name: 'Whiteboard', exact: true }),
  ).toBeChecked();
  await expect(
    filters.getByRole('checkbox', {
      name: 'Camera, microphone',
      exact: true,
    }),
  ).toBeChecked();
  if (isMobile) {
    await page.keyboard.press('Escape');
  }
  const filteredUrl = page.url();
  await details.focus();
  await page.keyboard.press('Enter');
  const profile = page.getByRole('article', { name: room });
  await expect(
    profile.getByRole('heading', { name: room, level: 1 }),
  ).toBeVisible();
  await expect(profile.getByText('Active', { exact: true })).toBeVisible();
  await expect(profile.getByText('Tầng 5', { exact: true })).toBeVisible();
  await expect(profile.getByText('8 seats', { exact: true })).toBeVisible();
  await expect(
    profile.getByText('Camera, microphone', { exact: true }),
  ).toBeVisible();
  if (isMobile) {
    await page.getByRole('button', { name: 'Show time grid' }).click();
  }
  await expect(
    page.getByRole('region', { name: 'Calendar time grid' }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole('link', { name: 'Back to rooms' }).click();
  await expect(page).toHaveURL(filteredUrl);
  await expect(details).toBeVisible();

  filters = await openRoomFilters(page, isMobile);
  await filters.getByLabel('Floor').fill('Tầng 99');
  await filters.getByRole('button', { name: 'Search rooms' }).click();
  await expect(page.getByText('No matching rooms.')).toBeVisible();
  await search
    .getByRole('link', { name: 'Clear filters', exact: true })
    .click();
  await expect(page).toHaveURL(/\/rooms$/u);
  filters = await openRoomFilters(page, isMobile);
  await expect(filters.getByLabel('Floor')).toHaveValue('');
  if (isMobile) {
    await page.keyboard.press('Escape');
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));

  await page.goto('/rooms/6f20b23a-130e-4e7d-b768-a61dd8125d49');
  await expect(page.getByRole('heading', { name: `${room} cũ` })).toBeVisible();
  await expect(page.getByText('Inactive', { exact: true })).toBeVisible();
  await expect(
    page.getByText('This room is closed to new bookings.'),
  ).toBeVisible();
  await page.goto('/rooms/480e0cb6-4a21-48ba-864d-df6429198a14');
  await expect(
    page.getByRole('heading', { name: 'Room not found' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to rooms' })).toBeVisible();
}
