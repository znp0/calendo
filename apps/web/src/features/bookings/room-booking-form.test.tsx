import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  BOOKINGS_QUERY_KEY,
  createBooking,
} from '@/features/bookings/bookings-api';
import { RoomBookingForm } from '@/features/bookings/room-booking-form';
import { BookingCalendar } from '@/features/rooms/booking-calendar';
import { scheduleRangesOverlap } from '@/features/rooms/room-calendar-range';
import {
  fetchCalendar,
  ROOM_CALENDARS_QUERY_KEY,
  ROOM_DISCOVERY_QUERY_KEY,
} from '@/features/rooms/rooms-api';
import type { CalendarBooking, Room } from '@/features/rooms/rooms-api';
import { ApiError } from '@/lib/api/client';

vi.mock('@/features/bookings/bookings-api', { spy: true });
vi.mock('@/features/rooms/rooms-api', { spy: true });

const requested = {
  startsAt: '2099-05-13T16:30:00.000Z',
  endsAt: '2099-05-13T17:30:00.000Z',
};
const room: Room = {
  id: 'room',
  name: 'Phòng họp Nguyễn Huệ',
  location: 'Tầng 12',
  capacity: 10,
  amenities: [],
  status: 'ACTIVE',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('room booking creation', () => {
  it('prefills the selected time without clearing the title and catches an invalid end time', async () => {
    const client = new QueryClient();
    const onCheckTime = vi.fn();
    const onBooked = vi.fn();
    const { rerender } = render(
      <QueryClientProvider client={client}>
        <RoomBookingForm
          room={room}
          suggested={null}
          onCheckTime={onCheckTime}
          onBooked={onBooked}
        />
      </QueryClientProvider>,
    );
    const title = screen.getByLabelText('Meeting title');
    fireEvent.change(title, { target: { value: 'Họp nhóm' } });
    rerender(
      <QueryClientProvider client={client}>
        <RoomBookingForm
          room={room}
          suggested={requested}
          onCheckTime={onCheckTime}
          onBooked={onBooked}
        />
      </QueryClientProvider>,
    );
    const start = screen.getByLabelText('Start date and time');
    const end = screen.getByLabelText('End date and time');
    expect(title).toHaveValue('Họp nhóm');
    expect(start).toHaveValue('2099-05-13T23:30');
    expect(end).toHaveValue('2099-05-14T00:30');
    fireEvent.click(screen.getByRole('button', { name: 'Check availability' }));
    expect(onCheckTime).toHaveBeenCalledWith(requested);
    fireEvent.change(end, { target: { value: '2099-05-13T23:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
    expect(
      await screen.findByText('The end time must be after the start time.'),
    ).toBeVisible();
    expect(end).toHaveFocus();
    expect(createBooking).not.toHaveBeenCalled();
  });

  it('keeps a stale request intact on conflict and refreshes views after booking a new time', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity } },
    });
    const discoveryKey = [...ROOM_DISCOVERY_QUERY_KEY, 'available'];
    const listsKey = [...BOOKINGS_QUERY_KEY, 'upcoming'];
    const allRoomsDayKey = [...ROOM_CALENDARS_QUERY_KEY, undefined, requested];
    for (const key of [discoveryKey, listsKey, allRoomsDayKey]) {
      client.setQueryData(key, []);
    }

    const booking: CalendarBooking = {
      startsAt: '2099-05-14T16:30:00.000Z',
      endsAt: '2099-05-14T17:30:00.000Z',
      id: 'booking',
      title: 'Họp nhóm',
      roomId: room.id,
      organizerId: 'organizer',
      status: 'CONFIRMED',
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
      room: { id: room.id, name: room.name, location: room.location },
      organizer: { id: 'organizer', name: 'Nguyễn An' },
    };
    const competingBooking = {
      ...booking,
      ...requested,
      id: 'competing-booking',
      title: 'Họp dự án',
    };
    const calendarItems: CalendarBooking[] = [];
    vi.mocked(fetchCalendar).mockImplementation(async (range) => ({
      ...range,
      items: calendarItems.filter((item) => scheduleRangesOverlap(range, item)),
    }));
    vi.mocked(createBooking)
      .mockImplementationOnce(async () => {
        calendarItems.push(competingBooking);
        throw new ApiError(409, { code: 'BOOKING_CONFLICT' });
      })
      .mockImplementationOnce(async () => {
        calendarItems.push(booking);
        return booking;
      });
    render(
      <QueryClientProvider client={client}>
        <BookingCalendar room={room} requested={requested} />
      </QueryClientProvider>,
    );

    const title = screen.getByLabelText('Meeting title');
    const start = screen.getByLabelText('Start date and time');
    const end = screen.getByLabelText('End date and time');
    const submit = screen.getByRole('button', { name: 'Confirm booking' });
    fireEvent.change(title, { target: { value: ' Họp nhóm ' } });
    expect(
      await screen.findByText('Available for selected time'),
    ).toBeVisible();
    fireEvent.click(submit);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Choose another time.',
    );
    expect(vi.mocked(createBooking).mock.calls[0]?.[0]).toEqual({
      ...requested,
      title: booking.title,
      roomId: room.id,
    });
    expect(title).toHaveValue(' Họp nhóm ');
    expect(start).toHaveValue('2099-05-13T23:30');
    expect(end).toHaveValue('2099-05-14T00:30');
    expect(
      await screen.findByText('Unavailable for selected time'),
    ).toBeVisible();

    fireEvent.change(start, { target: { value: '2099-05-14T23:30' } });
    fireEvent.change(end, { target: { value: '2099-05-15T00:30' } });
    fireEvent.click(submit);

    expect(await screen.findByText('Booking confirmed')).toBeVisible();
    expect(vi.mocked(createBooking).mock.calls[1]?.[0]).toEqual({
      title: booking.title,
      roomId: room.id,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
    });
    const agenda = await screen.findByRole('list', { name: 'Bookings' });
    expect(
      within(agenda).getByRole('button', { name: /Họp nhóm/u }),
    ).toHaveTextContent(/14 May 2099, 23:30.*15 May 2099, 00:30/u);
    for (const key of [discoveryKey, listsKey, allRoomsDayKey]) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    }
  });
});
