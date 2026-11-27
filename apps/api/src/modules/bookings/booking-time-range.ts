import { BadRequestException } from '@nestjs/common';

export interface BookingTimeRange {
  start: Date;
  end: Date;
}

export function ensureValidRange(start: Date, end: Date): void {
  if (end <= start) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
      fieldErrors: { endsAt: ['The end time must be after the start time.'] },
    });
  }
}

export function parseBookingTimeRange(
  startsAt: string,
  endsAt: string,
): BookingTimeRange {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  ensureValidRange(start, end);
  return { start, end };
}
