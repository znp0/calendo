'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { updatePassword } from '@/features/account/account-api';
import { AccountField } from '@/features/account/account-field';
import { FormError, getFormError } from '@/features/account/form-error';
import { useSession } from '@/features/account/session-provider';
import { ApiError } from '@/lib/api/client';

const passwordLength = { min: 15, max: 128 };
const passwordHint = `Use ${passwordLength.min} to ${passwordLength.max} characters.`;
const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: z.string().refine((value) => {
      const length = Array.from(value).length;
      return length >= passwordLength.min && length <= passwordLength.max;
    }, passwordHint),
    confirmation: z.string().min(1, 'Confirm your new password.'),
  })
  .refine(
    ({ newPassword, currentPassword }) => newPassword !== currentPassword,
    {
      path: ['newPassword'],
      message: 'Choose a different password.',
    },
  )
  .refine(({ newPassword, confirmation }) => newPassword === confirmation, {
    path: ['confirmation'],
    message: 'Passwords do not match.',
  });

export function ChangePasswordForm() {
  const { endSession } = useSession();
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmation: '' },
  });

  const submit = handleSubmit(async ({ currentPassword, newPassword }) => {
    clearErrors('root');
    try {
      await updatePassword({ currentPassword, newPassword });
      endSession('password-changed');
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          endSession('expired');
          return;
        }
        const current =
          error.code === 'INVALID_CURRENT_PASSWORD'
            ? error.message
            : error.fieldErrors?.currentPassword?.[0];
        const next = error.fieldErrors?.newPassword?.[0];
        if (current || next) {
          if (current) {
            setError(
              'currentPassword',
              { message: current },
              { shouldFocus: true },
            );
          }
          if (next) {
            setError(
              'newPassword',
              { message: next },
              { shouldFocus: !current },
            );
          }
          return;
        }
      }
      setError('root', {
        message: getFormError(
          error,
          'Could not change your password. Try again.',
        ),
      });
    }
  });

  return (
    <form method="post" noValidate onSubmit={submit} aria-busy={isSubmitting}>
      <FieldGroup>
        <AccountField
          {...register('currentPassword')}
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
          readOnly={isSubmitting}
          error={errors.currentPassword?.message}
        />
        <AccountField
          {...register('newPassword')}
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          readOnly={isSubmitting}
          description={passwordHint}
          error={errors.newPassword?.message}
        />
        <AccountField
          {...register('confirmation')}
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
          readOnly={isSubmitting}
          error={errors.confirmation?.message}
        />
        <FormError message={errors.root?.message} />
        <Button className="self-start" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save changes'}
        </Button>
      </FieldGroup>
    </form>
  );
}
