import type { Temporal } from 'temporal-polyfill';

import {
  SCHEDULE_TIME_ZONE,
  scheduleStartsInFuture,
} from '@/lib/schedule-time';
import type { ScheduleRange } from '@/lib/schedule-time';

export type CalendarView = 'day' | 'week';

// The room calendar endpoint limits availability checks to 31 days.
const MAX_ROOM_SLOT_MS = 31 * 86_400_000;

function boundaries(date: Temporal.PlainDate, view: CalendarView) {
  const start =
    view === 'week' ? date.subtract({ days: date.dayOfWeek - 1 }) : date;
  return { start, end: start.add({ days: view === 'week' ? 7 : 1 }) };
}

export function roomCalendarRange(
  date: Temporal.PlainDate,
  view: CalendarView,
): ScheduleRange {
  const { start, end } = boundaries(date, view);
  return {
    startsAt: start
      .toZonedDateTime(SCHEDULE_TIME_ZONE)
      .toInstant()
      .toString({ smallestUnit: 'millisecond' }),
    endsAt: end
      .toZonedDateTime(SCHEDULE_TIME_ZONE)
      .toInstant()
      .toString({ smallestUnit: 'millisecond' }),
  };
}

export function roomCalendarLabel(
  date: Temporal.PlainDate,
  view: CalendarView,
) {
  if (view === 'day') {
    return date.toLocaleString('en-GB', { dateStyle: 'full' });
  }

  const { start, end } = boundaries(date, view);
  return `${start.toLocaleString('en-GB', { dateStyle: 'medium' })} – ${end.subtract({ days: 1 }).toLocaleString('en-GB', { dateStyle: 'medium' })}`;
}

export function scheduleRangesOverlap(
  first: ScheduleRange,
  second: ScheduleRange,
) {
  return (
    Date.parse(first.startsAt) < Date.parse(second.endsAt) &&
    Date.parse(first.endsAt) > Date.parse(second.startsAt)
  );
}

export function roomSlotTimeError({ startsAt, endsAt }: ScheduleRange) {
  if (!scheduleStartsInFuture(startsAt)) {
    return {
      field: 'startsAt',
      message: 'Enter a start time in the future.',
    } as const;
  }
  if (Date.parse(endsAt) - Date.parse(startsAt) > MAX_ROOM_SLOT_MS) {
    return {
      field: 'endsAt',
      message: 'Select a time range of up to 31 days.',
    } as const;
  }
}
