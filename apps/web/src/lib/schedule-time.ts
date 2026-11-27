import { Temporal } from 'temporal-polyfill';
import { z } from 'zod';

export const SCHEDULE_TIME_ZONE = 'Asia/Ho_Chi_Minh';

export interface ScheduleRange {
  startsAt: string;
  endsAt: string;
}

const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: SCHEDULE_TIME_ZONE,
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatScheduleRange({ startsAt, endsAt }: ScheduleRange) {
  return dateTime.formatRange(new Date(startsAt), new Date(endsAt));
}

export function scheduleDate(timestamp: string) {
  return Temporal.Instant.from(timestamp)
    .toZonedDateTimeISO(SCHEDULE_TIME_ZONE)
    .toPlainDate();
}

export function scheduleStartsInFuture(timestamp: string) {
  return Date.parse(timestamp) > Date.now();
}

export function scheduleInputValue(
  timestamp?: string,
  precision: 'minute' | 'millisecond' = 'minute',
) {
  if (!timestamp) {
    return '';
  }

  return Temporal.Instant.from(timestamp)
    .toZonedDateTimeISO(SCHEDULE_TIME_ZONE)
    .toPlainDateTime()
    .toString({ smallestUnit: precision });
}

function scheduleRange(pattern: RegExp) {
  const scheduleInput = z.string().transform((value, context) => {
    if (!value) {
      return undefined;
    }

    try {
      if (pattern.test(value)) {
        return Temporal.PlainDateTime.from(value)
          .toZonedDateTime(SCHEDULE_TIME_ZONE)
          .toInstant()
          .toString({ smallestUnit: 'millisecond' });
      }
    } catch (error) {
      if (!(error instanceof RangeError)) {
        throw error;
      }
    }

    context.addIssue({
      code: 'custom',
      message: 'Enter a valid date and time.',
    });
    return z.NEVER;
  });

  return z
    .object({ startsAt: scheduleInput, endsAt: scheduleInput })
    .superRefine(({ startsAt, endsAt }, context) => {
      if (startsAt && !endsAt) {
        context.addIssue({
          code: 'custom',
          path: ['endsAt'],
          message: 'Enter an end date and time.',
        });
      } else if (endsAt && !startsAt) {
        context.addIssue({
          code: 'custom',
          path: ['startsAt'],
          message: 'Enter a start date and time.',
        });
      } else if (
        startsAt &&
        endsAt &&
        Date.parse(endsAt) <= Date.parse(startsAt)
      ) {
        context.addIssue({
          code: 'custom',
          path: ['endsAt'],
          message: 'The end time must be after the start time.',
        });
      }
    });
}

export const optionalScheduleRange = scheduleRange(
  /^(?!0000)\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/u,
);
export const preciseScheduleRange = scheduleRange(
  /^(?!0000)\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/u,
);
