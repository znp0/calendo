import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  BOOKINGS_QUERY_KEY,
  cancelBooking,
  fetchBookings,
  updateBooking,
} from '@/features/bookings/bookings-api';
import type { BookingListItem } from '@/features/bookings/bookings-api';
import { MyBookings } from '@/features/bookings/my-bookings';
import {
  fetchRooms,
  ROOM_CALENDARS_QUERY_KEY,
  ROOM_DISCOVERY_QUERY_KEY,
} from '@/features/rooms/rooms-api';
import type { Room } from '@/features/rooms/rooms-api';
import { ApiError } from '@/lib/api/client';

vi.mock('@/features/bookings/bookings-api', { spy: true });
vi.mock('@/features/rooms/rooms-api', { spy: true });

const currentRoom = {
  id: 'first',
  name: 'Phòng họp Nguyễn Huệ',
  location: 'Tầng 12',
};
const otherRoom: Room = {
  id: 'second',
  name: 'Phòng họp Bến Thành',
  location: 'Tầng 8',
  status: 'ACTIVE',
  capacity: 12,
  amenities: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const upcoming: BookingListItem = {
  id: 'upcoming',
  title: 'Họp nhóm',
  roomId: currentRoom.id,
  room: currentRoom,
  organizerId: 'organizer',
  organizer: { id: 'organizer', name: 'Lê Linh' },
  startsAt: '2099-05-13T16:30:00.000Z',
  endsAt: '2099-05-13T17:30:00.000Z',
  status: 'CONFIRMED',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function renderBookings() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const affectedQueries = [
    [...ROOM_CALENDARS_QUERY_KEY, 'all'],
    [...ROOM_CALENDARS_QUERY_KEY, currentRoom.id],
    [...ROOM_CALENDARS_QUERY_KEY, otherRoom.id],
    [...ROOM_DISCOVERY_QUERY_KEY, 'available'],
    [...BOOKINGS_QUERY_KEY, 'other page'],
  ];
  for (const key of affectedQueries) {
    client.setQueryData(key, []);
  }
  render(
    <QueryClientProvider client={client}>
      <MyBookings />
    </QueryClientProvider>,
  );
  return {
    checkAffectedQueries: () => {
      for (const key of affectedQueries) {
        expect(client.getQueryState(key)?.isInvalidated).toBe(true);
      }
    },
  };
}

describe('My bookings', () => {
  it('pages through personal results and moves a cancelled booking into read-only history', async () => {
    const past = {
      ...upcoming,
      id: 'past',
      title: 'Last meeting',
      startsAt: '2026-01-01T00:00:00.000Z',
      endsAt: '2026-01-01T00:30:00.000Z',
    };
    const firstPage = Array.from({ length: 20 }, (_, index) => ({
      ...upcoming,
      id: `booking-${index}`,
      title: `Meeting ${index + 1}`,
    }));
    const cancelled = { ...upcoming, status: 'CANCELLED' } as const;
    let bookingWasCancelled = false;
    vi.mocked(cancelBooking).mockImplementation(async () => {
      bookingWasCancelled = true;
      return cancelled;
    });
    vi.mocked(fetchBookings).mockImplementation(
      async ({ page = 1, pageSize = 20, view }) => {
        const result = { page, pageSize };
        if (view === 'PAST') {
          return { ...result, items: [past], total: 1 };
        }
        if (view === 'CANCELLED') {
          const items = bookingWasCancelled ? [cancelled] : [];
          return { ...result, items, total: items.length };
        }
        const total = bookingWasCancelled ? 20 : 21;
        const items = page === 1 ? firstPage : [upcoming];
        return { ...result, total, items };
      },
    );
    const { checkAffectedQueries } = renderBookings();

    expect(
      await screen.findByRole('article', { name: 'Meeting 1' }),
    ).toBeVisible();
    expect(fetchBookings).toHaveBeenCalledExactlyOnceWith(
      { scope: 'MINE', view: 'UPCOMING', page: 1, pageSize: 20 },
      expect.any(AbortSignal),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    const article = await screen.findByRole('article', {
      name: upcoming.title,
    });
    expect(screen.getByText('Page 2 of 2')).toBeVisible();
    expect(
      within(article).getByRole('link', { name: currentRoom.name }),
    ).toHaveAttribute('href', '/rooms/first');
    expect(within(article).getByText('Lê Linh')).toBeVisible();

    const trigger = within(article).getByRole('button', {
      name: 'Cancel booking',
    });
    fireEvent.click(trigger);
    const firstDialog = await screen.findByRole('alertdialog', {
      name: 'Cancel booking?',
    });
    expect(within(firstDialog).getByText(upcoming.title)).toBeVisible();
    expect(
      within(firstDialog).getByText(/23:30.*00:30.*UTC\+7/u),
    ).toBeVisible();
    fireEvent.click(
      within(firstDialog).getByRole('button', { name: 'Keep booking' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(),
    );
    expect(cancelBooking).not.toHaveBeenCalled();

    fireEvent.click(trigger);
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel booking' }),
    );
    expect(await screen.findByText('Booking cancelled')).toBeVisible();
    expect(cancelBooking).toHaveBeenCalledExactlyOnceWith(upcoming.id);
    expect(
      await screen.findByRole('article', { name: 'Meeting 1' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('article', { name: upcoming.title }),
    ).not.toBeInTheDocument();
    checkAffectedQueries();

    fireEvent.click(screen.getByRole('tab', { name: 'Cancelled' }));
    const history = await screen.findByRole('article', {
      name: upcoming.title,
    });
    expect(within(history).getByText('Cancelled')).toBeVisible();
    expect(within(history).queryByRole('button')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Past' }));
    expect(
      within(
        await screen.findByRole('article', { name: past.title }),
      ).queryByRole('button'),
    ).not.toBeInTheDocument();
  });

  it('keeps a conflicting room and time edit intact and refreshes views when the retry succeeds', async () => {
    const edited = {
      ...upcoming,
      title: 'Họp dự án',
      roomId: otherRoom.id,
      room: otherRoom,
      startsAt: '2099-05-14T16:15:00.000Z',
      endsAt: '2099-05-14T17:45:00.000Z',
    };
    let item = upcoming;
    vi.mocked(fetchBookings).mockImplementation(async () => ({
      items: [item],
      total: 1,
      page: 1,
      pageSize: 20,
    }));
    vi.mocked(fetchRooms).mockResolvedValue({
      items: [otherRoom],
      total: 1,
      page: 1,
      pageSize: 100,
    });
    vi.mocked(updateBooking)
      .mockRejectedValueOnce(new ApiError(409, { code: 'BOOKING_CONFLICT' }))
      .mockImplementationOnce(async () => {
        item = edited;
        return edited;
      });
    const { checkAffectedQueries } = renderBookings();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Edit booking' }),
    );
    const editor = within(
      await screen.findByRole('dialog', { name: 'Edit booking' }),
    );
    const title = editor.getByLabelText('Meeting title');
    const room = editor.getByLabelText('Room');
    const startsAt = editor.getByLabelText('Start date and time');
    const endsAt = editor.getByLabelText('End date and time');
    expect(room).toHaveTextContent(currentRoom.name);
    expect(startsAt).toHaveValue('2099-05-13T23:30');
    expect(endsAt).toHaveValue('2099-05-14T00:30');

    fireEvent.change(title, { target: { value: edited.title } });
    fireEvent.click(room);
    const option = await screen.findByRole('option', {
      name: /Phòng họp Bến Thành/u,
    });
    fireEvent.pointerDown(option);
    fireEvent.click(option);
    fireEvent.change(startsAt, { target: { value: '2099-05-14T23:15' } });
    fireEvent.change(endsAt, { target: { value: '2099-05-15T00:45' } });
    fireEvent.click(editor.getByRole('button', { name: 'Save changes' }));
    expect(
      await editor.findByText(/Choose another room or time/u),
    ).toBeVisible();
    expect(title).toHaveValue(edited.title);
    expect(room).toHaveTextContent(otherRoom.name);
    expect(startsAt).toHaveValue('2099-05-14T23:15');
    expect(endsAt).toHaveValue('2099-05-15T00:45');
    expect(updateBooking).toHaveBeenCalledWith(upcoming.id, {
      title: edited.title,
      roomId: otherRoom.id,
      startsAt: edited.startsAt,
      endsAt: edited.endsAt,
    });

    fireEvent.click(editor.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Booking updated')).toBeVisible();
    const card = await screen.findByRole('article', { name: edited.title });
    expect(
      within(card).getByRole('link', { name: otherRoom.name }),
    ).toBeVisible();
    checkAffectedQueries();
  });

  it('sends only the changed title for an inactive room booking with second precision', async () => {
    const booking = {
      ...upcoming,
      startsAt: '2099-05-13T16:30:15.123Z',
      endsAt: '2099-05-13T16:30:45.000Z',
    };
    vi.mocked(fetchBookings).mockResolvedValue({
      items: [booking],
      total: 1,
      page: 1,
      pageSize: 20,
    });
    vi.mocked(fetchRooms).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      pageSize: 100,
    });
    vi.mocked(updateBooking).mockResolvedValue({
      ...booking,
      title: 'Weekly planning',
    });
    renderBookings();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Edit booking' }),
    );
    const editor = within(
      await screen.findByRole('dialog', { name: 'Edit booking' }),
    );
    await waitFor(() =>
      expect(editor.getByLabelText('Room')).toHaveTextContent(
        '(current, inactive)',
      ),
    );
    fireEvent.change(editor.getByLabelText('Meeting title'), {
      target: { value: 'Weekly planning' },
    });
    fireEvent.click(editor.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Booking updated')).toBeVisible();
    expect(updateBooking).toHaveBeenCalledExactlyOnceWith(booking.id, {
      title: 'Weekly planning',
    });
  });
});
