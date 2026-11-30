import { expect, test } from '@playwright/test';

import { chooseOption } from './support/select';
import { openRoomFilters } from './support/room-filters';

import {
  csrfHeaders,
  openMainNavigation,
  useSignedInSession,
} from './support/account';
import {
  createReservation,
  findRoom,
  vietnamDate,
  vietnamTime,
} from './support/bookings';
import type { Booking } from './support/bookings';

const member = 'booking-member@example.test';
const colleague = 'booking-colleague@example.test';
const roomName = 'Z Room 03';
const otherRoomName = 'Z Room 04';

test('a member recovers from stale room availability and immediately sees their booking', async ({
  page,
  request,
  isMobile,
}, testInfo) => {
  const dayOffset = 21 + (isMobile ? 6 : 0) + testInfo.retry * 2;
  const firstDay = vietnamDate(dayOffset);
  const nextDay = vietnamDate(dayOffset + 1);
  const yesterday = vietnamDate(-1);
  const title = `Họp qua nửa đêm ${testInfo.project.name}-${testInfo.retry}`;

  await useSignedInSession(page.request, member);
  await useSignedInSession(request, colleague);
  await page.goto('/');
  const room = await findRoom(request, roomName);

  await test.step('search in Vietnam time and open the available room by keyboard', async () => {
    const nav = await openMainNavigation(page, isMobile);
    await nav.getByRole('link', { name: 'Rooms' }).click();
    const search = page.getByRole('search', { name: 'Find meeting rooms' });
    await search.getByLabel('Room name').fill(roomName);
    const filters = isMobile ? await openRoomFilters(page, true) : search;
    await filters.getByLabel('Start date and time').fill(`${firstDay}T23:00`);
    await filters.getByLabel('End date and time').fill(`${nextDay}T00:15`);
    await filters.getByRole('button', { name: 'Search rooms' }).click();
    const results = page.getByRole('list', { name: 'Meeting rooms' });
    await expect(
      results.getByText('Available for selected time'),
    ).toBeVisible();
    const details = results.getByRole('link', {
      name: `View details for ${roomName}`,
    });
    await details.press('Enter');
  });

  const calendar = page.getByRole('region', { name: 'Room availability' });
  const form = page.getByRole('form', { name: 'Book room' });
  const start = form.getByLabel('Start date and time');
  const end = form.getByLabel('End date and time');
  const meetingTitle = form.getByLabel('Meeting title');
  const confirm = form.getByRole('button', { name: 'Confirm booking' });
  await expect(start).toHaveValue(`${firstDay}T23:00`);
  await expect(end).toHaveValue(`${nextDay}T00:15`);
  await expect(calendar.getByText('Available for selected time')).toBeVisible();

  await test.step('reject invalid times and recover from a real booking conflict', async () => {
    await meetingTitle.fill(title);
    await end.fill(`${firstDay}T23:00`);
    await confirm.click();
    await expect(
      form.getByText('The end time must be after the start time.'),
    ).toBeVisible();
    await expect(end).toBeFocused();
    await start.fill(`${yesterday}T23:00`);
    await end.fill(`${yesterday}T23:30`);
    await confirm.click();
    await expect(
      form.getByText('Enter a start time in the future.'),
    ).toBeVisible();
    await expect(start).toBeFocused();

    await start.fill(`${firstDay}T23:00`);
    await end.fill(`${nextDay}T00:15`);
    const blockingRange = {
      startsAt: vietnamTime(firstDay, '23:00'),
      endsAt: vietnamTime(firstDay, '23:30'),
    };
    await createReservation(request, {
      ...blockingRange,
      roomId: room.id,
      title: `Earlier meeting ${testInfo.project.name}-${testInfo.retry}`,
    });
    const otherRoom = await findRoom(request, otherRoomName);
    await createReservation(request, {
      ...blockingRange,
      roomId: otherRoom.id,
      title: `Parallel meeting ${title}`,
    });

    await confirm.click();
    await expect(form.getByRole('alert')).toContainText(
      'This room is already booked for part of that time. Choose another time.',
    );
    await expect(meetingTitle).toHaveValue(title);
    await expect(start).toHaveValue(`${firstDay}T23:00`);
    await expect(end).toHaveValue(`${nextDay}T00:15`);
    await expect(
      calendar.getByText('Unavailable for selected time'),
    ).toBeVisible();

    await start.fill(`${firstDay}T23:30`);
    const response = page.waitForResponse(
      (result) =>
        new URL(result.url()).pathname === '/api/v1/bookings' &&
        result.request().method() === 'POST',
    );
    await confirm.click();
    const created = await response;
    expect(created.status()).toBe(201);
    expect(await created.json()).toMatchObject({
      title,
      roomId: room.id,
      startsAt: vietnamTime(firstDay, '23:30'),
      endsAt: vietnamTime(nextDay, '00:15'),
      status: 'CONFIRMED',
    });
    await expect(form.getByRole('status')).toContainText('Booking confirmed');
  });

  await test.step('inspect the booking on both Vietnam dates and in personal bookings', async () => {
    const calendarDate = calendar.getByLabel('Go to date');
    const view = calendar.getByLabel('Calendar view');
    await expect(calendarDate).toHaveValue(firstDay);
    await expect(view).toContainText('Day');
    const grid = calendar.getByRole('region', { name: 'Calendar time grid' });
    const bookings = isMobile
      ? calendar.getByRole('list', { name: 'Bookings' })
      : grid;
    const entry = bookings
      .locator('[aria-haspopup="dialog"]')
      .filter({ hasText: title });
    await expect(entry).toHaveCount(1);
    await entry.press('Enter');
    const details = page.getByRole('dialog', { name: title });
    await expect(details).toContainText(roomName);
    await expect(details).toContainText('Trần Bình');
    await expect(details).toContainText(/23:30.*00:15/u);
    await page.keyboard.press('Escape');
    await expect(entry).toBeFocused();

    await calendar.getByRole('button', { name: 'Next day' }).click();
    await expect(calendarDate).toHaveValue(nextDay);
    await expect(entry).toHaveCount(1);
    await chooseOption(view, 'Week');
    if (isMobile) {
      await calendar.getByRole('button', { name: 'Show time grid' }).click();
    }
    await expect(grid).toBeVisible();
    await expect(grid.getByText(title, { exact: true }).first()).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);

    const nav = await openMainNavigation(page, isMobile);
    await nav.getByRole('link', { name: 'My bookings' }).click();
    const record = page.getByRole('article', { name: title });
    await expect(record).toContainText('Confirmed');
    await expect(record).toContainText(/23:30.*00:15/u);
    await expect(record).toContainText('Trần Bình');
    await page.getByRole('tab', { name: 'Past' }).click();
    await expect(page.getByText('No past bookings')).toBeVisible();
  });
});

test('a member can move and cancel their booking, with conflicts and unauthorized changes rejected', async ({
  page,
  request,
  isMobile,
}, testInfo) => {
  const day = vietnamDate(35 + (isMobile ? 3 : 0) + testInfo.retry);
  const title = `Họp cần thay đổi ${testInfo.project.name}-${testInfo.retry}`;
  const editedTitle = `Cập nhật ${title}`;
  const initialTime = {
    startsAt: vietnamTime(day, '10:00'),
    endsAt: vietnamTime(day, '10:30'),
  };

  await useSignedInSession(page.request, member);
  await useSignedInSession(request, colleague);
  await page.goto('/');
  const original = await findRoom(request, roomName);
  const destination = await findRoom(request, otherRoomName);
  const booking = await createReservation(page.request, {
    ...initialTime,
    roomId: original.id,
    title,
  });
  await createReservation(request, {
    ...initialTime,
    roomId: destination.id,
    title: `Block ${title}`,
  });

  await test.step('reject changes from a different member with a valid session and CSRF token', async () => {
    const headers = await csrfHeaders(request);
    const path = `/api/v1/bookings/${booking.id}`;
    const update = await request.patch(path, {
      headers,
      data: { title: editedTitle },
    });
    expect(update.status()).toBe(403);
    const cancel = await request.post(`${path}/cancel`, { headers });
    expect(cancel.status()).toBe(403);
  });

  const nav = await openMainNavigation(page, isMobile);
  await nav.getByRole('link', { name: 'My bookings' }).click();
  const row = page.getByRole('article', { name: title, exact: true });
  await row.getByRole('button', { name: 'Edit booking' }).press('Enter');
  const editor = page.getByRole('dialog', { name: 'Edit booking' });
  const roomField = editor.getByLabel('Room', { exact: true });
  const save = editor.getByRole('button', { name: 'Save changes' });

  await test.step('keep the original reservation after a conflicting move and save a new time', async () => {
    await editor.getByLabel('Meeting title').fill(editedTitle);
    await chooseOption(roomField, new RegExp(destination.name));
    await save.click();
    await expect(editor.getByRole('alert')).toContainText(
      'This room is already booked for part of that time. Choose another room or time.',
    );
    await expect(editor.getByLabel('Meeting title')).toHaveValue(editedTitle);
    await expect(roomField).toContainText(destination.name);

    const response = await page.request.get('/api/v1/bookings', {
      params: { roomId: original.id },
    });
    await expect(response).toBeOK();
    const { items }: { items: Booking[] } = await response.json();
    expect(items).toContainEqual(
      expect.objectContaining({
        id: booking.id,
        title,
        roomId: original.id,
        ...initialTime,
        status: 'CONFIRMED',
      }),
    );

    await editor.getByLabel('Start date and time').fill(`${day}T10:30`);
    await editor.getByLabel('End date and time').fill(`${day}T11:00`);
    await save.click();
    await expect(editor).toBeHidden();
    await expect(row).toHaveCount(0);
  });

  await test.step('cancel by keyboard, retain history, and reuse the released slot', async () => {
    const updated = page.getByRole('article', {
      name: editedTitle,
      exact: true,
    });
    await expect(updated).toContainText(otherRoomName);
    await expect(updated).toContainText(/10:30.*11:00/u);
    const cancel = updated.getByRole('button', { name: 'Cancel booking' });
    await cancel.press('Enter');
    const confirmation = page.getByRole('alertdialog', {
      name: 'Cancel booking?',
    });
    await expect(
      confirmation.getByRole('button', { name: 'Keep booking' }),
    ).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(cancel).toBeFocused();
    await cancel.press('Enter');
    await confirmation
      .getByRole('button', { name: 'Cancel booking' })
      .press('Enter');
    await expect(
      page.getByText('Booking cancelled', { exact: true }),
    ).toBeVisible();
    await expect(updated).toHaveCount(0);
    await page.getByRole('tab', { name: 'Cancelled' }).press('Enter');
    await expect(updated).toContainText('Cancelled');
    await expect(updated.getByRole('button')).toHaveCount(0);

    await createReservation(request, {
      title: `Reused slot ${title}`,
      roomId: destination.id,
      startsAt: vietnamTime(day, '10:30'),
      endsAt: vietnamTime(day, '11:00'),
    });
  });
});
