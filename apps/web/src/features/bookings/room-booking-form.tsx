import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FieldGroup, FieldLegend, FieldSet } from '@/components/ui/field';
import { InputField } from '@/components/ui/input-field';
import { FormError, getFormError } from '@/features/account/form-error';
import {
  BOOKINGS_QUERY_KEY,
  createBooking,
} from '@/features/bookings/bookings-api';
import type { Booking } from '@/features/bookings/bookings-api';
import { roomSlotTimeError } from '@/features/rooms/room-calendar-range';
import {
  ROOM_CALENDARS_QUERY_KEY,
  ROOM_DISCOVERY_QUERY_KEY,
} from '@/features/rooms/rooms-api';
import type { Room } from '@/features/rooms/rooms-api';
import { ApiError } from '@/lib/api/client';
import {
  formatScheduleRange,
  optionalScheduleRange,
  scheduleInputValue,
  scheduleStartsInFuture,
} from '@/lib/schedule-time';
import type { ScheduleRange } from '@/lib/schedule-time';

interface BookingDraft extends ScheduleRange {
  title: string;
}

const bookingFields = ['title', 'startsAt', 'endsAt'] as const;

export function RoomBookingForm({
  room,
  suggested,
  onCheckTime,
  onBooked,
}: {
  room: Pick<Room, 'id' | 'name' | 'location'>;
  suggested: ScheduleRange | null;
  onCheckTime: (range: ScheduleRange) => void;
  onBooked: (booking: Booking) => void;
}) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    getValues,
    resetField,
    clearErrors,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BookingDraft>({
    defaultValues: {
      title: '',
      startsAt: scheduleInputValue(suggested?.startsAt),
      endsAt: scheduleInputValue(suggested?.endsAt),
    },
  });
  const { mutateAsync: book, data: booked } = useMutation({
    mutationFn: createBooking,
  });

  useEffect(() => {
    resetField('startsAt', {
      defaultValue: scheduleInputValue(suggested?.startsAt),
    });
    resetField('endsAt', {
      defaultValue: scheduleInputValue(suggested?.endsAt),
    });
    clearErrors('root');
  }, [clearErrors, resetField, suggested]);

  function readTime(values: ScheduleRange) {
    const result = optionalScheduleRange.safeParse(values);
    if (!result.success) {
      const { fieldErrors } = result.error.flatten();
      const field = fieldErrors.startsAt ? 'startsAt' : 'endsAt';
      setError(
        field,
        { message: fieldErrors[field]?.[0] },
        { shouldFocus: true },
      );
      return;
    }

    const { startsAt, endsAt } = result.data;
    if (!startsAt) {
      setError(
        'startsAt',
        { message: 'Enter a start date and time.' },
        { shouldFocus: true },
      );
      return;
    }
    if (!endsAt) {
      setError(
        'endsAt',
        { message: 'Enter an end date and time.' },
        { shouldFocus: true },
      );
      return;
    }
    return { startsAt, endsAt };
  }

  function refreshAvailability() {
    void queryClient.invalidateQueries({ queryKey: ROOM_CALENDARS_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: ROOM_DISCOVERY_QUERY_KEY });
  }

  function checkTime() {
    clearErrors(['startsAt', 'endsAt']);
    clearErrors('root');
    const time = readTime(getValues());
    if (!time) {
      return;
    }
    const error = roomSlotTimeError(time);
    if (error) {
      setError(error.field, { message: error.message }, { shouldFocus: true });
      return;
    }
    onCheckTime(time);
  }

  async function submit(draft: BookingDraft) {
    const title = draft.title.trim();
    if (!title || Array.from(title).length > 128 || title.includes('\0')) {
      setError(
        'title',
        {
          message: title
            ? 'Enter a meeting title with up to 128 characters.'
            : 'Enter a meeting title.',
        },
        { shouldFocus: true },
      );
      return;
    }
    const time = readTime(draft);
    if (!time) {
      return;
    }
    if (!scheduleStartsInFuture(time.startsAt)) {
      setError(
        'startsAt',
        { message: 'Enter a start time in the future.' },
        { shouldFocus: true },
      );
      return;
    }

    try {
      const booking = await book({ title, roomId: room.id, ...time });
      resetField('title');
      onBooked(booking);
      refreshAvailability();
      void queryClient.invalidateQueries({ queryKey: BOOKINGS_QUERY_KEY });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'BOOKING_CONFLICT') {
          setError('root', {
            message:
              'This room is already booked for part of that time. Choose another time.',
          });
          refreshAvailability();
          return;
        }
        if (error.code === 'ROOM_INACTIVE' || error.status === 404) {
          setError('root', {
            message:
              'This room is no longer available to book. Choose another room.',
          });
          refreshAvailability();
          return;
        }
        let hasFieldError = false;
        for (const field of bookingFields) {
          const message = error.fieldErrors?.[field]?.[0];
          if (message) {
            setError(field, { message }, { shouldFocus: !hasFieldError });
            hasFieldError = true;
          }
        }
        if (hasFieldError) {
          return;
        }
      }
      setError('root', {
        message: getFormError(
          error,
          'Could not confirm the booking. Try again.',
        ),
      });
    }
  }

  return (
    <form
      method="post"
      onSubmit={handleSubmit(submit)}
      noValidate
      aria-label="Book room"
      aria-busy={isSubmitting}
    >
      <FieldGroup>
        <InputField
          {...register('title')}
          label="Meeting title"
          error={errors.title?.message}
          readOnly={isSubmitting}
          required
        />
        <FieldSet>
          <FieldLegend>Time (UTC+7)</FieldLegend>
          <FieldGroup>
            <InputField
              {...register('startsAt')}
              label="Start date and time"
              type="datetime-local"
              error={errors.startsAt?.message}
              readOnly={isSubmitting}
              required
            />
            <InputField
              {...register('endsAt')}
              label="End date and time"
              type="datetime-local"
              error={errors.endsAt?.message}
              readOnly={isSubmitting}
              required
            />
          </FieldGroup>
        </FieldSet>
        <FormError message={errors.root?.message} />
        {booked && (
          <Alert role="status">
            <AlertTitle>Booking confirmed</AlertTitle>
            <AlertDescription className="wrap-anywhere">
              <span className="block font-semibold">{booked.title}</span>
              <span className="block">
                {room.name} · {room.location}
              </span>
              <span className="tabular-nums">
                {formatScheduleRange(booked)} (UTC+7)
              </span>
            </AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Confirming…' : 'Confirm booking'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isSubmitting}
            onClick={checkTime}
          >
            Check availability
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
