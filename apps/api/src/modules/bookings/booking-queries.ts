import type { Prisma } from '@/generated/prisma/client';
import type { BookingTimeRange } from '@/modules/bookings/booking-time-range';

export const bookingRoomAndOrganizerInclude = {
  organizer: { select: { id: true, name: true } },
  room: { select: { id: true, name: true, location: true } },
} as const satisfies Prisma.BookingInclude;

export function confirmedBookingsDuringWindowWhere({
  start,
  end,
}: BookingTimeRange): Prisma.BookingWhereInput {
  return { status: 'CONFIRMED', startsAt: { lt: end }, endsAt: { gt: start } };
}
