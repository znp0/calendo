import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { InputField } from '@/components/ui/input-field';
import { SelectField } from '@/components/ui/select-field';
import { FormError, getFormError } from '@/features/account/form-error';
import {
  BOOKING_FIELDS,
  BookingTimeFields,
  bookingTitleError,
  parseBookingTimes,
} from '@/features/bookings/booking-fields';
import type { BookingDraft } from '@/features/bookings/booking-fields';
import {
  bookingChangedElsewhere,
  refreshBookingAvailability,
  refreshBookingViews,
} from '@/features/bookings/booking-queries';
import { updateBooking } from '@/features/bookings/bookings-api';
import type {
  Booking,
  BookingListItem,
  UpdateBooking,
} from '@/features/bookings/bookings-api';
import { fetchRooms, ROOMS_QUERY_KEY } from '@/features/rooms/rooms-api';
import { ApiError } from '@/lib/api/client';
import { fetchAllPages } from '@/lib/api/fetch-all-pages';
import {
  scheduleInputValue,
  scheduleStartsInFuture,
} from '@/lib/schedule-time';

export interface BookingDialogProps {
  booking: BookingListItem;
  open: boolean;
  onClose: () => void;
  onOpenChangeComplete: (open: boolean) => void;
  finalFocus: () => HTMLElement | null;
  onSaved: (booking: Booking) => void;
}

const ROOM_OPTIONS_KEY = [...ROOMS_QUERY_KEY, 'booking-options'] as const;

type EditDraft = BookingDraft & { roomId: string };

export function BookingEditor({
  booking,
  open,
  onClose,
  onOpenChangeComplete,
  finalFocus,
  onSaved,
}: BookingDialogProps) {
  const roomFieldId = useId();
  const roomErrorId = `${roomFieldId}-error`;
  const queryClient = useQueryClient();
  const rooms = useQuery({
    queryKey: ROOM_OPTIONS_KEY,
    queryFn: ({ signal }) =>
      fetchAllPages((page, pageSize) =>
        fetchRooms({ status: 'ACTIVE', page, pageSize }, signal),
      ),
  });
  const inactiveCurrentRoom =
    rooms.isSuccess && !rooms.data.some(({ id }) => id === booking.roomId);
  const precise = [booking.startsAt, booking.endsAt].some(
    (time) => Date.parse(time) % 60_000 !== 0,
  );
  const precision = precise ? 'millisecond' : 'minute';
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EditDraft>({
    defaultValues: {
      title: booking.title,
      roomId: booking.roomId,
      startsAt: scheduleInputValue(booking.startsAt, precision),
      endsAt: scheduleInputValue(booking.endsAt, precision),
    },
  });
  const mutation = useMutation({
    mutationFn: (changes: UpdateBooking) => updateBooking(booking.id, changes),
  });

  async function submit(draft: EditDraft) {
    const title = draft.title.trim();
    const titleError = bookingTitleError(title);
    if (titleError) {
      setError('title', { message: titleError }, { shouldFocus: true });
      return;
    }
    const { time, error } = parseBookingTimes(draft, precise);
    if (error) {
      setError(error.field, { message: error.message }, { shouldFocus: true });
      return;
    }
    const changes: UpdateBooking = {};
    if (title !== booking.title) {
      changes.title = title;
    }
    if (draft.roomId !== booking.roomId) {
      changes.roomId = draft.roomId;
    }
    for (const field of ['startsAt', 'endsAt'] as const) {
      if (Date.parse(time[field]) !== Date.parse(booking[field])) {
        changes[field] = time[field];
      }
    }
    if (changes.startsAt && !scheduleStartsInFuture(changes.startsAt)) {
      setError(
        'startsAt',
        { message: 'Enter a start time in the future.' },
        { shouldFocus: true },
      );
      return;
    }
    if (Object.keys(changes).length === 0) {
      setError('root', {
        message: 'Change the title, room, or time before saving.',
      });
      return;
    }

    try {
      const saved = await mutation.mutateAsync(changes);
      onSaved(saved);
      refreshBookingViews(queryClient);
    } catch (error) {
      if (bookingChangedElsewhere(error)) {
        refreshBookingViews(queryClient);
      }
      if (error instanceof ApiError) {
        if (error.code === 'BOOKING_CONFLICT') {
          refreshBookingAvailability(queryClient);
          setError('root', {
            message:
              'This room is already booked for part of that time. Choose another room or time.',
          });
          return;
        }
        if (error.code === 'ROOM_INACTIVE') {
          refreshBookingAvailability(queryClient);
        }

        let hasFieldError = false;
        for (const field of [...BOOKING_FIELDS, 'roomId'] as const) {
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
        message: getFormError(error, 'Could not save the booking. Try again.'),
      });
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen, event) => {
        if (!nextOpen) {
          if (isSubmitting) {
            event.cancel();
          } else {
            onClose();
          }
        }
      }}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <DialogContent finalFocus={finalFocus} showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Edit booking</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            <span className="block">{booking.title}</span>
            <span className="block">Organizer: {booking.organizer.name}</span>
          </DialogDescription>
        </DialogHeader>
        <form
          method="post"
          onSubmit={handleSubmit(submit)}
          noValidate
          aria-label="Edit booking"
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
            <Field
              data-invalid={Boolean(errors.roomId)}
              data-disabled={isSubmitting}
            >
              <FieldLabel htmlFor={roomFieldId}>Room</FieldLabel>
              <Controller
                control={control}
                name="roomId"
                render={({ field }) => (
                  <SelectField
                    name={field.name}
                    value={field.value}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    id={roomFieldId}
                    aria-invalid={Boolean(errors.roomId)}
                    aria-describedby={errors.roomId ? roomErrorId : undefined}
                    disabled={isSubmitting}
                    options={[
                      {
                        value: booking.roomId,
                        label: `${booking.room.name} · ${booking.room.location} ${inactiveCurrentRoom ? '(current, inactive)' : '(current)'}`,
                      },
                      ...(rooms.data ?? [])
                        .filter(({ id }) => id !== booking.roomId)
                        .map((room) => ({
                          value: room.id,
                          label: `${room.name} · ${room.location}`,
                        })),
                    ]}
                  />
                )}
              />
              {errors.roomId && (
                <FieldError id={roomErrorId}>
                  {errors.roomId.message}
                </FieldError>
              )}
              {rooms.isPending && (
                <FieldDescription role="status">
                  Loading room options…
                </FieldDescription>
              )}
              {rooms.error && (
                <div className="flex flex-wrap items-center gap-2">
                  <FieldDescription>
                    Could not load other rooms.
                  </FieldDescription>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={rooms.isFetching}
                    onClick={() => void rooms.refetch()}
                  >
                    Retry room list
                  </Button>
                </div>
              )}
            </Field>
            <BookingTimeFields
              start={register('startsAt')}
              end={register('endsAt')}
              errors={errors}
              readOnly={isSubmitting}
              step={precise ? '0.001' : undefined}
            />
            <FormError message={errors.root?.message} />
            <DialogFooter>
              <DialogClose
                render={
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                  />
                }
              >
                Close
              </DialogClose>
              <Button
                type="submit"
                disabled={
                  isSubmitting || bookingChangedElsewhere(mutation.error)
                }
              >
                {isSubmitting ? 'Saving…' : 'Save changes'}
              </Button>
            </DialogFooter>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
