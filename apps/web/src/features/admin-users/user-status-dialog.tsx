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
import { updateUser } from '@/features/admin-users/admin-users-api';
import type { UserAccount } from '@/features/admin-users/admin-users-api';
import type { UserDialogProps } from '@/features/admin-users/user-account-dialog';
import { LAST_ADMIN_MESSAGE } from '@/features/admin-users/user-options';
import { ApiError } from '@/lib/api/client';

export function UserStatusDialog({
  account,
  open,
  onClose,
  onOpenChangeComplete,
  getFinalFocus,
  onSaved,
}: UserDialogProps & { account: UserAccount }) {
  const deactivate = account.status === 'ACTIVE';
  const title = deactivate ? 'Deactivate account' : 'Activate account';
  const { mutate, isPending, error } = useMutation({
    mutationFn: () =>
      updateUser(account.id, { status: deactivate ? 'INACTIVE' : 'ACTIVE' }),
    onSuccess: (updated) =>
      onSaved(
        updated,
        deactivate ? 'Account deactivated.' : 'Account activated.',
      ),
  });
  const message =
    error instanceof ApiError && error.code === 'LAST_ACTIVE_ADMIN'
      ? LAST_ADMIN_MESSAGE
      : getFormError(error, 'Could not change the account status. Try again.');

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
              ? `${account.name} will lose access immediately. Their account record and existing bookings will be preserved.`
              : `${account.name} will be able to sign in again.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <FormError message={message} />}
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
