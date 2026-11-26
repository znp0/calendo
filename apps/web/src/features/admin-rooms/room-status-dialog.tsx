import { useMutation } from '@tanstack/react-query';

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
import { updateRoom } from '@/features/admin-rooms/admin-rooms-api';
import type { Room } from '@/features/admin-rooms/admin-rooms-api';
import type { RoomDialogProps } from '@/features/admin-rooms/room-management';

export function RoomStatusDialog({
  room,
  open,
  onClose,
  onOpenChangeComplete,
  getFinalFocus,
  onSaved,
}: RoomDialogProps & { room: Room }) {
  const deactivate = room.status === 'ACTIVE';
  const title = deactivate ? 'Deactivate room' : 'Activate room';
  const { mutate, isPending, error } = useMutation({
    mutationFn: () =>
      updateRoom(room.id, { status: deactivate ? 'INACTIVE' : 'ACTIVE' }),
    onSuccess: (updated) =>
      onSaved(updated, deactivate ? 'Room deactivated.' : 'Room activated.'),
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
      <AlertDialogContent finalFocus={getFinalFocus} aria-busy={isPending}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}?</AlertDialogTitle>
          <AlertDialogDescription>
            {deactivate
              ? `Deactivating ${room.name} prevents new bookings. Existing reservations will be preserved.`
              : `Activating ${room.name} makes it available for new bookings.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <FormError
            message={getFormError(
              error,
              'Could not change the room status. Try again.',
            )}
          />
        )}
        <AlertDialogFooter>
          <AlertDialogCancel type="button" disabled={isPending}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            type="button"
            variant={deactivate ? 'destructive' : 'default'}
            disabled={isPending}
            onClick={() => mutate()}
          >
            {isPending ? 'Saving…' : title}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
