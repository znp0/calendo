import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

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
  await filters.getByLabel('Organizer').selectOption({ label: organizer });
  await filters
    .getByLabel('Room', { exact: true })
    .selectOption({ label: oldRoom });
  await filters.getByLabel('Booking view').selectOption('PAST');
  await apply.click();
  await expect(record(pastTitle)).toBeVisible();
  await expect(record(pastTitle).getByRole('button')).toHaveCount(0);
  await expect(record(title)).toHaveCount(0);

  await filters
    .getByLabel('Room', { exact: true })
    .selectOption({ label: sourceRoom });
  await filters.getByLabel('Booking view').selectOption('UPCOMING');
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
  await editor
    .getByLabel('Room', { exact: true })
    .selectOption({ label: destinationRoom });
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(editor).toBeHidden();
  await expect(
    section.getByText('Booking updated', { exact: true }),
  ).toBeVisible();
  await expect(
    section.getByText('No bookings match your filters'),
  ).toBeVisible();

  await filters
    .getByLabel('Room', { exact: true })
    .selectOption({ label: destinationRoom });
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

  await filters.getByLabel('Booking view').selectOption('CANCELLED');
  await apply.click();
  await expect(
    record(editedTitle).getByText('Cancelled', { exact: true }),
  ).toBeVisible();
  await expect(record(editedTitle).getByRole('button')).toHaveCount(0);
  await filters.getByRole('button', { name: 'Clear filters' }).click();
  await expect(filters.getByLabel('Booking view')).toHaveValue('ALL');
  await expect(filters.getByLabel('Organizer')).toHaveValue('');
  await expect(filters.getByLabel('Room', { exact: true })).toHaveValue('');
  await expect(list).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
}
