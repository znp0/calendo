import { expect, test } from '@playwright/test';

import { chooseOption } from './support/select';

import { csrfHeaders, useSignedInSession } from './support/account';
import {
  createReservation,
  findRoom,
  vietnamDate,
  vietnamTime,
} from './support/bookings';

test.use({ colorScheme: 'dark' });

test('an admin can manage room details, amenities and activation', async ({
  page,
  isMobile,
}, testInfo) => {
  const suffix = `${testInfo.project.name}-${testInfo.retry}`;
  const name = `Phòng họp Nguyễn Huệ ${suffix}`;
  const updatedName = `Phòng họp Bến Thành ${suffix}`;

  await useSignedInSession(page.request, 'admin@example.test');
  await page.goto('/');
  await page
    .getByRole('main')
    .getByRole('link', { name: /Administration/u })
    .click();

  await page.route(
    '**/api/v1/rooms?*',
    (route) => route.fulfill({ status: 503 }),
    { times: 1 },
  );
  await page.getByRole('link', { name: 'Room management' }).click();
  await expect(page).toHaveURL(/\/admin\/rooms$/u);
  const management = page.getByRole('region', { name: 'Room management' });
  await expect(management.getByRole('alert')).toContainText(
    'Could not load rooms.',
  );
  await page.getByRole('button', { name: 'Try again' }).click();

  const pages = page.getByRole('navigation', { name: 'Room pages' });
  await pages.getByRole('button', { name: 'Next' }).click();
  await expect(pages).toContainText('Page 2');
  await expect(
    page.getByRole('button', { name: 'Edit Z Room 21' }),
  ).toBeVisible();
  await pages.getByRole('button', { name: 'Previous' }).click();
  await expect(pages).toContainText('Page 1');

  const create = page.getByRole('button', { name: 'Create room' });
  const editor = page.getByRole('dialog');
  const confirmation = page.getByRole('alertdialog');
  const filters = page.getByRole('search', { name: 'Filter rooms' });
  await expect(
    filters.getByRole('button', { name: 'Clear filters' }),
  ).toBeDisabled();

  await create.click();
  await editor.getByRole('button', { name: 'Create room' }).click();
  await expect(editor.getByLabel('Room name')).toBeFocused();
  await expect(editor.getByText('Enter a room name.')).toBeVisible();

  await editor.getByLabel('Room name').fill(name);
  await editor.getByLabel('Floor').fill('Tầng 12');
  await editor.getByLabel('Capacity').fill('0');
  await editor.getByRole('button', { name: 'Add amenity' }).click();
  await expect(editor.getByLabel('Amenity 1', { exact: true })).toBeFocused();
  await editor
    .getByLabel('Amenity 1', { exact: true })
    .fill('Camera, microphone');
  await editor.getByRole('button', { name: 'Create room' }).click();
  await expect(editor.getByLabel('Capacity')).toBeFocused();
  await expect(
    editor.getByText('Enter a capacity of at least 1.'),
  ).toBeVisible();
  await expect(editor.getByLabel('Room name')).toHaveValue(name);
  await expect(editor.getByLabel('Amenity 1', { exact: true })).toHaveValue(
    'Camera, microphone',
  );
  await editor.getByLabel('Capacity').fill('8');
  await editor.getByRole('button', { name: 'Create room' }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByText('Room created.')).toBeVisible();
  await expect(create).toBeFocused();

  await filters.getByLabel('Search by room name').fill(name);
  await filters.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByText('1 room', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: `Edit ${name}` }).click();
  await expect(editor.getByLabel('Floor')).toHaveValue('Tầng 12');
  await expect(editor.getByLabel('Capacity')).toHaveValue('8');
  await expect(editor.getByLabel('Amenity 1', { exact: true })).toHaveValue(
    'Camera, microphone',
  );
  await editor.getByLabel('Room name').fill(updatedName);
  await editor.getByLabel('Floor').fill('Tầng 7');
  await editor.getByLabel('Capacity').fill('14');
  await editor.getByRole('button', { name: 'Remove amenity 1' }).click();
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Room updated.')).toBeVisible();
  await expect(page.getByText('No rooms match your filters.')).toBeVisible();
  await expect(create).toBeFocused();

  const room = await findRoom(page.request, updatedName);
  const day = vietnamDate(21);
  const booking = await createReservation(page.request, {
    title: `Room history ${suffix}`,
    roomId: room.id,
    startsAt: vietnamTime(day, '10:00'),
    endsAt: vietnamTime(day, '10:30'),
  });

  await filters.getByLabel('Search by room name').fill(updatedName);
  await chooseOption(filters.getByLabel('Status'), 'Active');
  await filters.getByRole('button', { name: 'Apply filters' }).click();
  const deactivate = page.getByRole('button', {
    name: `Deactivate ${updatedName}`,
  });
  await deactivate.click();
  await expect(confirmation).toContainText(
    'Existing reservations will be preserved.',
  );
  await page.keyboard.press('Escape');
  await expect(confirmation).toBeHidden();
  await expect(deactivate).toBeFocused();
  await deactivate.click();
  await confirmation.getByRole('button', { name: 'Deactivate room' }).click();
  await expect(page.getByText('Room deactivated.')).toBeVisible();
  await expect(page.getByText('No rooms match your filters.')).toBeVisible();
  await expect(create).toBeFocused();

  const retained = await page.request.get('/api/v1/bookings', {
    params: { scope: 'ALL', roomId: room.id },
  });
  await expect(retained).toBeOK();
  expect(await retained.json()).toMatchObject({ items: [booking] });
  const rejected = await page.request.post('/api/v1/bookings', {
    headers: await csrfHeaders(page.request),
    data: {
      title: 'New reservation for an inactive room',
      roomId: room.id,
      startsAt: vietnamTime(day, '10:30'),
      endsAt: vietnamTime(day, '11:00'),
    },
  });
  expect(rejected.status()).toBe(409);
  expect(await rejected.json()).toMatchObject({ code: 'ROOM_INACTIVE' });

  await page.reload();
  await filters.getByLabel('Search by room name').fill(updatedName);
  await chooseOption(filters.getByLabel('Status'), 'Inactive');
  await filters.getByRole('button', { name: 'Apply filters' }).click();
  const records = page.getByRole(isMobile ? 'list' : 'table', {
    name: 'Rooms',
    exact: true,
  });
  await expect(records.getByText('Inactive', { exact: true })).toBeVisible();
  await expect(records.getByText('Tầng 7', { exact: true })).toBeVisible();
  await expect(records.getByText('14', { exact: true })).toBeVisible();
  await expect(records.getByText('None', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: `Activate ${updatedName}` }).click();
  await confirmation.getByRole('button', { name: 'Activate room' }).click();
  await expect(page.getByText('Room activated.')).toBeVisible();
  await expect(page.getByText('No rooms match your filters.')).toBeVisible();

  await filters.getByRole('button', { name: 'Clear filters' }).click();
  await expect(
    filters.getByRole('button', { name: 'Clear filters' }),
  ).toBeDisabled();
  await expect(deactivate).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
});
