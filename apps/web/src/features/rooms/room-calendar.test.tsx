import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RoomCalendarGrid } from '@/features/rooms/room-calendar-grid';
import {
  roomCalendarRange,
  scheduleRangesOverlap,
} from '@/features/rooms/room-calendar-range';
import {
  parseRoomSearch,
  readRoomSearch,
  roomSearchHref,
} from '@/features/rooms/room-search-params';
import type { CalendarBooking } from '@/features/rooms/rooms-api';
import { formatScheduleRange, scheduleDate } from '@/lib/schedule-time';

const startsAt = '2026-12-06T16:30:00.000Z';
const endsAt = '2026-12-06T17:30:00.000Z';

describe('room availability in Vietnam time', () => {
  it('preserves a requested time across midnight and across result pages', () => {
    const params = new URLSearchParams({
      location: 'Tầng 12',
      startsAt: '2026-12-06T23:30',
      endsAt: '2026-12-07T00:30',
    });
    const filters = parseRoomSearch(readRoomSearch(params)).data!;

    expect(filters).toMatchObject({ startsAt, endsAt, location: 'Tầng 12' });
    const detail = new URL(
      roomSearchHref('/rooms/room', filters, 2),
      'https://calendo.test',
    );
    expect(detail.searchParams.get('page')).toBe('2');
    expect(parseRoomSearch(readRoomSearch(detail.searchParams)).data).toEqual(
      filters,
    );

    params.delete('endsAt');
    expect(
      parseRoomSearch(readRoomSearch(params)).error?.issues[0]?.path,
    ).toEqual(['endsAt']);
    params.set('endsAt', '2026-12-06T23:30');
    expect(parseRoomSearch(readRoomSearch(params)).success).toBe(false);
  });

  it('uses Vietnam midnight and Monday boundaries and permits adjacent slots', () => {
    const date = scheduleDate(endsAt);
    expect(date.toString()).toBe('2026-12-07');
    const day = roomCalendarRange(date, 'day');
    expect(day).toEqual({
      startsAt: '2026-12-06T17:00:00.000Z',
      endsAt: '2026-12-07T17:00:00.000Z',
    });
    expect(roomCalendarRange(date.add({ days: 3 }), 'week')).toEqual({
      startsAt: day.startsAt,
      endsAt: '2026-12-13T17:00:00.000Z',
    });
    expect(scheduleRangesOverlap(day, { startsAt, endsAt })).toBe(true);
    expect(
      scheduleRangesOverlap(
        { startsAt: endsAt, endsAt: day.endsAt },
        { startsAt, endsAt },
      ),
    ).toBe(false);
    expect(formatScheduleRange({ startsAt, endsAt })).toMatch(
      /6 Dec 2026, 23:30.*7 Dec 2026, 00:30/u,
    );
  });

  it('renders simultaneous bookings with their room names on the following Vietnam date', async () => {
    const booking: CalendarBooking = {
      id: 'booking',
      roomId: 'room',
      organizerId: 'organizer',
      title: 'Họp nhóm',
      startsAt: '2026-12-06T18:30:00.000Z',
      endsAt: '2026-12-06T19:30:00.000Z',
      createdAt: startsAt,
      updatedAt: startsAt,
      status: 'CONFIRMED',
      organizer: { id: 'organizer', name: 'Nguyễn An' },
      room: { id: 'room', name: 'Nguyễn Huệ', location: 'Tầng 12' },
    };
    const otherRoom = { id: 'other-room', name: 'Phòng B', location: 'Tầng 8' };
    const concurrent: CalendarBooking = {
      ...booking,
      id: 'other-booking',
      roomId: otherRoom.id,
      room: otherRoom,
      title: 'Họp dự án',
    };
    const onBooking = vi.fn();
    render(
      <RoomCalendarGrid
        bookings={[booking, concurrent]}
        date="2026-12-07"
        view="day"
        canSelect={false}
        showRoom
        selected={null}
        onSelect={vi.fn()}
        onBooking={onBooking}
      />,
    );

    const event = await screen.findByRole('button', { name: /Họp nhóm/u });
    expect(event).toHaveTextContent(/01:30.*02:30/u);
    expect(event).toHaveTextContent('Nguyễn Huệ');
    expect(
      screen.getByRole('button', { name: /Phòng B.*Họp dự án/u }),
    ).toBeVisible();
    expect(event).toHaveAttribute('aria-haspopup', 'dialog');
    fireEvent.click(event);
    expect(onBooking).toHaveBeenCalledWith(booking.id, event);
  });
});
