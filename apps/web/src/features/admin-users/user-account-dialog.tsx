import { zodResolver } from '@hookform/resolvers/zod';
import { useId } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { InputField } from '@/components/ui/input-field';
import { SelectField } from '@/components/ui/select-field';
import { FormError, getFormError } from '@/features/account/form-error';
import {
  newPasswordSchema,
  PASSWORD_HINT,
} from '@/features/account/password-schema';
import { useSession } from '@/features/account/session-provider';
import { createUser, updateUser } from '@/features/admin-users/admin-users-api';
import type {
  UpdateUser,
  UserAccount,
} from '@/features/admin-users/admin-users-api';
import {
  LAST_ADMIN_MESSAGE,
  USER_ROLE_LABELS,
} from '@/features/admin-users/user-options';
import { ApiError } from '@/lib/api/client';

const ACCOUNT_FIELDS = ['name', 'email', 'role', 'password'] as const;
const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name.')
    .refine(
      (value) => Array.from(value).length <= 128 && !value.includes('\0'),
      'Enter a name with up to 128 characters.',
    ),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, 'Use an email address with up to 254 characters.')
    .pipe(z.email('Enter a valid email address.')),
  role: z.enum(['MEMBER', 'ADMIN']),
});
const accountFormSchema = z.discriminatedUnion('mode', [
  profileSchema.extend({ mode: z.literal('edit') }),
  profileSchema.extend({
    mode: z.literal('create'),
    password: newPasswordSchema,
  }),
]);

export interface UserDialogProps {
  open: boolean;
  onClose: () => void;
  onOpenChangeComplete: (open: boolean) => void;
  getFinalFocus: () => HTMLElement | null;
  onSaved: (account: UserAccount, message: string) => void;
}

export function UserAccountDialog({
  account,
  open,
  onClose,
  onOpenChangeComplete,
  getFinalFocus,
  onSaved,
}: UserDialogProps & { account?: UserAccount }) {
  const id = useId();
  const submitLabel = account ? 'Save changes' : 'Create account';
  const { endSession } = useSession();
  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof accountFormSchema>>({
    resolver: zodResolver(accountFormSchema),
    defaultValues: account
      ? {
          mode: 'edit',
          name: account.name,
          email: account.email,
          role: account.role,
        }
      : { mode: 'create', name: '', email: '', role: 'MEMBER', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    clearErrors('root');
    const { name, email, role } = values;

    try {
      if (account) {
        const changes: UpdateUser = {};
        if (name !== account.name) {
          changes.name = name;
        }
        if (email !== account.email) {
          changes.email = email;
        }
        if (role !== account.role) {
          changes.role = role;
        }
        if (!Object.keys(changes).length) {
          setError('root', { message: 'Change a field before saving.' });
          return;
        }

        const updated = await updateUser(account.id, changes);
        onSaved(updated, 'Account updated.');
      } else if (values.mode === 'create') {
        const created = await createUser({
          name,
          email,
          role,
          password: values.password,
        });
        reset();
        onSaved(created, 'Account created.');
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 401) {
          endSession('expired');
          return;
        }
        if (error.code === 'LAST_ACTIVE_ADMIN') {
          setError(
            'role',
            { message: LAST_ADMIN_MESSAGE },
            { shouldFocus: true },
          );
          return;
        }

        let hasFieldError = false;
        for (const field of ACCOUNT_FIELDS) {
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
        message: getFormError(error, 'Could not save the account. Try again.'),
      });
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen, event) => {
        if (!nextOpen) {
          if (isSubmitting) {
            event.cancel();
          } else {
            reset();
            onClose();
          }
        }
      }}
      onOpenChangeComplete={onOpenChangeComplete}
      disablePointerDismissal
    >
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        finalFocus={getFinalFocus}
      >
        <DialogHeader>
          <DialogTitle>
            {account ? 'Edit account' : 'Create account'}
          </DialogTitle>
        </DialogHeader>
        <form
          method="post"
          noValidate
          onSubmit={submit}
          aria-busy={isSubmitting}
          className="flex flex-col gap-6"
        >
          <FieldGroup>
            <InputField
              {...register('name')}
              label="Name"
              placeholder="e.g. Nguyễn An"
              autoComplete="off"
              required
              readOnly={isSubmitting}
              error={errors.name?.message}
            />
            <InputField
              {...register('email')}
              label="Work email"
              type="email"
              placeholder="name@example.com"
              autoComplete="off"
              required
              readOnly={isSubmitting}
              error={errors.email?.message}
            />
            <Field data-invalid={Boolean(errors.role)}>
              <FieldLabel htmlFor={`${id}-role`}>Role</FieldLabel>
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  <SelectField
                    name={field.name}
                    value={field.value}
                    onValueChange={field.onChange}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    id={`${id}-role`}
                    disabled={isSubmitting}
                    aria-invalid={Boolean(errors.role)}
                    aria-describedby={
                      errors.role ? `${id}-role-error` : undefined
                    }
                    options={Object.entries(USER_ROLE_LABELS).map(
                      ([value, label]) => ({ value, label }),
                    )}
                  />
                )}
              />
              {errors.role && (
                <FieldError id={`${id}-role-error`}>
                  {errors.role.message}
                </FieldError>
              )}
            </Field>
            {!account && (
              <InputField
                {...register('password')}
                label="Initial password"
                type="password"
                placeholder="Set an initial password"
                autoComplete="new-password"
                required
                readOnly={isSubmitting}
                description={PASSWORD_HINT}
                error={
                  'password' in errors ? errors.password?.message : undefined
                }
              />
            )}
          </FieldGroup>
          <FormError message={errors.root?.message} />
          <DialogFooter>
            <DialogClose
              render={
                <Button
                  variant="outline"
                  type="button"
                  disabled={isSubmitting}
                />
              }
            >
              Cancel
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
