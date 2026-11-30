import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import { chooseOption } from './select';

export async function exerciseBookingAdministration(
  page: Page,
  isMobile: boolean,
  suffix: string,
) {
  const title = `Họp dự án ${suffix}`;
  const editedTitle = `Họp dự án cập nhật ${suffix}`;
  const pastTitle = `Họp đã qua ${suffix}`;
  const organizer = `Nguyễn An · member-${suffix}@example.test`;
  const sourceRoom = 'Z Room 01 · Tầng 12';
  const destinationRoom = 'Z Room 02 · Tầng 12';
  const oldRoom = 'Phòng họp Nguyễn Huệ cũ · Tầng 5 (inactive)';

  await page.route(
    '**/api/v1/bookings?*',
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await page.getByRole('link', { name: 'All bookings', exact: true }).click();
  const section = page.getByRole('region', { name: 'All bookings' });
  const filters = section.getByRole('search', { name: 'Filter bookings' });
  await expect(
    filters.getByRole('button', { name: 'Clear filters' }),
  ).toBeDisabled();
  const list = section.getByRole(isMobile ? 'list' : 'table', {
    name: 'Organization bookings',
  });
  const record = (name: string) =>
    list.getByRole(isMobile ? 'article' : 'row', { name, exact: true });
  const apply = filters.getByRole('button', { name: 'Apply filters' });

  await expect(section.getByRole('alert')).toContainText(
    'Could not load bookings.',
  );
  await section.getByRole('button', { name: 'Try again' }).click();
  await expect(list).toBeVisible();
  await chooseOption(filters.getByLabel('Organizer'), organizer);
  await chooseOption(filters.getByLabel('Room', { exact: true }), oldRoom);
  await chooseOption(filters.getByLabel('Booking view'), 'Past');
  await apply.click();
  await expect(record(pastTitle)).toBeVisible();
  await expect(record(pastTitle).getByRole('button')).toHaveCount(0);
  await expect(record(title)).toHaveCount(0);

  await chooseOption(filters.getByLabel('Room', { exact: true }), sourceRoom);
  await chooseOption(filters.getByLabel('Booking view'), 'Upcoming');
  await apply.click();
  const booking = record(title);
  await expect(booking.getByText('Nguyễn An')).toBeVisible();
  await expect(booking).toContainText(/23:30.*00:15/u);
  await expect(booking.getByRole('link', { name: 'Z Room 01' })).toBeVisible();

  await booking.getByRole('button', { name: 'Edit booking' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit booking' });
  await expect(editor.getByLabel('Start date and time')).toHaveValue(
    /T23:30$/u,
  );
  await editor.getByLabel('Meeting title').fill(editedTitle);
  await chooseOption(
    editor.getByLabel('Room', { exact: true }),
    destinationRoom,
  );
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(editor).toBeHidden();
  await expect(
    section.getByText('Booking updated', { exact: true }),
  ).toBeVisible();
  await expect(
    section.getByText('No bookings match your filters'),
  ).toBeVisible();

  await chooseOption(
    filters.getByLabel('Room', { exact: true }),
    destinationRoom,
  );
  await apply.click();
  await record(editedTitle)
    .getByRole('button', { name: 'Cancel booking' })
    .click();
  const confirmation = page.getByRole('alertdialog', {
    name: 'Cancel booking?',
  });
  await expect(
    confirmation.getByRole('button', { name: 'Keep booking' }),
  ).toBeFocused();
  await expect(confirmation).toContainText(editedTitle);
  await confirmation.getByRole('button', { name: 'Cancel booking' }).click();
  await expect(confirmation).toBeHidden();
  await expect(
    section.getByText('Booking cancelled', { exact: true }),
  ).toBeVisible();
  await expect(
    section.getByText('No bookings match your filters'),
  ).toBeVisible();

  await chooseOption(filters.getByLabel('Booking view'), 'Cancelled');
  await apply.click();
  await expect(
    record(editedTitle).getByText('Cancelled', { exact: true }),
  ).toBeVisible();
  await expect(record(editedTitle).getByRole('button')).toHaveCount(0);
  await filters.getByRole('button', { name: 'Clear filters' }).click();
  await expect(
    filters.getByRole('button', { name: 'Clear filters' }),
  ).toBeDisabled();
  await expect(filters.getByLabel('Booking view')).toHaveText('All bookings');
  await expect(filters.getByLabel('Organizer')).toHaveText('All organizers');
  await expect(filters.getByLabel('Room', { exact: true })).toHaveText(
    'All rooms',
  );
  await expect(list).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
}
