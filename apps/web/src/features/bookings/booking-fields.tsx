import type { FieldErrors, UseFormRegisterReturn } from 'react-hook-form';
import { z } from 'zod';

import { FieldGroup, FieldLegend, FieldSet } from '@/components/ui/field';
import { InputField } from '@/components/ui/input-field';
import {
  optionalScheduleRange,
  preciseScheduleRange,
} from '@/lib/schedule-time';
import type { ScheduleRange } from '@/lib/schedule-time';

export interface BookingDraft extends ScheduleRange {
  title: string;
}

export const BOOKING_FIELDS = ['title', 'startsAt', 'endsAt'] as const;

export function bookingTitleError(title: string) {
  if (!title) {
    return 'Enter a meeting title.';
  }
  if (Array.from(title).length > 128 || title.includes('\0')) {
    return 'Enter a meeting title with up to 128 characters.';
  }
}

export function parseBookingTimes(
  values: ScheduleRange,
  precise = false,
):
  | { time: ScheduleRange; error?: never }
  | { time?: never; error: { field: keyof ScheduleRange; message: string } } {
  const result = (
    precise ? preciseScheduleRange : optionalScheduleRange
  ).safeParse(values);
  if (!result.success) {
    const { fieldErrors } = z.flattenError(result.error);
    const field = fieldErrors.startsAt ? 'startsAt' : 'endsAt';
    return {
      error: {
        field,
        message: fieldErrors[field]?.[0] ?? 'Enter a valid date and time.',
      },
    };
  }

  const { startsAt, endsAt } = result.data;
  if (!startsAt) {
    return {
      error: { field: 'startsAt', message: 'Enter a start date and time.' },
    };
  }
  if (!endsAt) {
    return {
      error: { field: 'endsAt', message: 'Enter an end date and time.' },
    };
  }
  return { time: { startsAt, endsAt } };
}

export function BookingTimeFields({
  start,
  end,
  errors,
  readOnly,
  step,
}: {
  start: UseFormRegisterReturn<'startsAt'>;
  end: UseFormRegisterReturn<'endsAt'>;
  errors: FieldErrors<BookingDraft>;
  readOnly: boolean;
  step?: string;
}) {
  return (
    <FieldSet>
      <FieldLegend>Time (UTC+7)</FieldLegend>
      <FieldGroup>
        <InputField
          {...start}
          label="Start date and time"
          type="datetime-local"
          error={errors.startsAt?.message}
          readOnly={readOnly}
          step={step}
          required
        />
        <InputField
          {...end}
          label="End date and time"
          type="datetime-local"
          error={errors.endsAt?.message}
          readOnly={readOnly}
          step={step}
          required
        />
      </FieldGroup>
    </FieldSet>
  );
}
