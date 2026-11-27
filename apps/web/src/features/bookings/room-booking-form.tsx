import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { InputField } from '@/components/ui/input-field';
import { FormError, getFormError } from '@/features/account/form-error';
import {
  BOOKING_FIELDS,
  BookingTimeFields,
  bookingTitleError,
  parseBookingTimes,
} from '@/features/bookings/booking-fields';
import type { BookingDraft } from '@/features/bookings/booking-fields';
import {
  refreshBookingAvailability,
  refreshBookingViews,
} from '@/features/bookings/booking-queries';
import { createBooking } from '@/features/bookings/bookings-api';
import type { Booking } from '@/features/bookings/bookings-api';
import { roomSlotTimeError } from '@/features/rooms/room-calendar-range';
import type { Room } from '@/features/rooms/rooms-api';
import { ApiError } from '@/lib/api/client';
import {
  formatScheduleRange,
  scheduleInputValue,
  scheduleStartsInFuture,
} from '@/lib/schedule-time';
import type { ScheduleRange } from '@/lib/schedule-time';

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
    const { time, error } = parseBookingTimes(values);
    if (error) {
      setError(error.field, { message: error.message }, { shouldFocus: true });
      return;
    }
    return time;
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
    const titleError = bookingTitleError(title);
    if (titleError) {
      setError('title', { message: titleError }, { shouldFocus: true });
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
      refreshBookingViews(queryClient);
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'BOOKING_CONFLICT') {
          setError('root', {
            message:
              'This room is already booked for part of that time. Choose another time.',
          });
          refreshBookingAvailability(queryClient);
          return;
        }
        if (error.code === 'ROOM_INACTIVE' || error.status === 404) {
          setError('root', {
            message:
              'This room is no longer available to book. Choose another room.',
          });
          refreshBookingAvailability(queryClient);
          return;
        }
        let hasFieldError = false;
        for (const field of BOOKING_FIELDS) {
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
        <BookingTimeFields
          start={register('startsAt')}
          end={register('endsAt')}
          errors={errors}
          readOnly={isSubmitting}
        />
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
