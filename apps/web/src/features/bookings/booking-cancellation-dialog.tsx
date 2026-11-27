import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { FormError, getFormError } from '@/features/account/form-error';
import type { BookingDialogProps } from '@/features/bookings/booking-editor';
import {
  bookingChangedElsewhere,
  refreshBookingViews,
} from '@/features/bookings/booking-queries';
import { cancelBooking } from '@/features/bookings/bookings-api';
import { formatScheduleRange } from '@/lib/schedule-time';

export function BookingCancellationDialog({
  booking,
  open,
  onClose,
  onOpenChangeComplete,
  finalFocus,
  onSaved,
}: BookingDialogProps) {
  const queryClient = useQueryClient();
  const keepBooking = useRef<HTMLButtonElement>(null);
  const { mutate, isPending, error } = useMutation({
    mutationFn: () => cancelBooking(booking.id),
    onSuccess: (saved) => {
      onSaved(saved);
      refreshBookingViews(queryClient);
    },
    onError: (error) => {
      if (bookingChangedElsewhere(error)) {
        refreshBookingViews(queryClient);
      }
    },
  });

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen, event) => {
        if (!nextOpen) {
          if (isPending) {
            event.cancel();
          } else {
            onClose();
          }
        }
      }}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <AlertDialogContent
        initialFocus={keepBooking}
        finalFocus={finalFocus}
        aria-busy={isPending}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel booking?</AlertDialogTitle>
          <AlertDialogDescription>
            <strong className="block text-foreground">{booking.title}</strong>
            <span className="block tabular-nums">
              {formatScheduleRange(booking)} (UTC+7)
            </span>
            <span className="block wrap-anywhere">
              {booking.room.name} · {booking.organizer.name}
            </span>
            <span className="mt-2 block">
              This releases the room and keeps the reservation in the booking
              history.
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <FormError
            message={getFormError(
              error,
              'Could not cancel the booking. Try again.',
            )}
          />
        )}
        <AlertDialogFooter>
          <AlertDialogCancel
            ref={keepBooking}
            type="button"
            disabled={isPending}
          >
            Keep booking
          </AlertDialogCancel>
          <AlertDialogAction
            type="button"
            variant="destructive"
            disabled={isPending || bookingChangedElsewhere(error)}
            onClick={() => mutate()}
          >
            {isPending ? 'Cancelling…' : 'Cancel booking'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
