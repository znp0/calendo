import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export async function exerciseRoomDiscovery(page: Page, isMobile: boolean) {
  const room = 'Phòng họp Nguyễn Huệ';
  const filterText = 'Whiteboard\nCamera, microphone';

  await page.route(
    '**/api/v1/rooms?*',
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

  const filters = page.getByRole('search', { name: 'Find meeting rooms' });
  await filters.getByLabel('Room name').fill('Nguyễn Huệ');
  await filters.getByLabel('Floor').fill('tầng 5');
  await filters.getByLabel('Minimum capacity').fill('0');
  await filters.getByLabel('Amenities', { exact: true }).fill(filterText);
  await filters.getByRole('button', { name: 'Search rooms' }).click();
  await expect(filters.getByLabel('Minimum capacity')).toBeFocused();
  await expect(filters.getByRole('alert')).toContainText(
    'Enter a whole number from 1',
  );

  await filters.getByLabel('Minimum capacity').fill('8');
  await filters.getByRole('button', { name: 'Search rooms' }).click();
  const results = page.getByRole('list', { name: 'Meeting rooms' });
  const details = results.getByRole('link', {
    name: `View details for ${room}`,
    exact: true,
  });
  await expect(details).toBeVisible();
  await expect(results.getByRole('heading', { level: 2 })).toHaveCount(1);
  const search = new URL(page.url()).searchParams;
  expect(search.get('name')).toBe('Nguyễn Huệ');
  expect(search.get('location')).toBe('tầng 5');
  expect(search.get('minCapacity')).toBe('8');
  expect(search.getAll('amenities')).toEqual([
    'Whiteboard',
    'Camera, microphone',
  ]);
  expect(search.has('page')).toBe(false);

  await page.reload();
  await expect(filters.getByLabel('Room name')).toHaveValue('Nguyễn Huệ');
  await expect(filters.getByLabel('Floor')).toHaveValue('tầng 5');
  await expect(filters.getByLabel('Minimum capacity')).toHaveValue('8');
  await expect(filters.getByLabel('Amenities', { exact: true })).toHaveValue(
    filterText,
  );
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

  await filters.getByLabel('Floor').fill('Tầng 99');
  await filters.getByRole('button', { name: 'Search rooms' }).click();
  await expect(page.getByText('No matching rooms.')).toBeVisible();
  await filters.getByRole('link', { name: 'Clear filters' }).click();
  await expect(page).toHaveURL(/\/rooms$/u);
  await expect(filters.getByLabel('Floor')).toHaveValue('');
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
