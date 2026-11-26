'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { signIn } from '@/features/account/account-api';
import { AccountField } from '@/features/account/account-field';
import { FormError, getFormError } from '@/features/account/form-error';
import { ApiError } from '@/lib/api/client';

const loginSchema = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address.')),
  password: z.string().min(1, 'Enter your password.'),
});

export function LoginForm() {
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    clearErrors('root');
    try {
      await signIn(values);
      window.location.replace('/');
    } catch (error) {
      if (error instanceof ApiError) {
        const email = error.fieldErrors?.email?.[0];
        const password = error.fieldErrors?.password?.[0];
        if (email || password) {
          if (email) {
            setError('email', { message: email }, { shouldFocus: true });
          }
          if (password) {
            setError(
              'password',
              { message: password },
              { shouldFocus: !email },
            );
          }
          return;
        }
      }
      setError('root', {
        message: getFormError(error, 'Could not sign in. Try again.'),
      });
    }
  });

  return (
    <form method="post" noValidate onSubmit={submit} aria-busy={isSubmitting}>
      <FieldGroup>
        <AccountField
          {...register('email')}
          label="Work email"
          type="email"
          placeholder="name@example.com"
          autoComplete="username"
          required
          readOnly={isSubmitting}
          error={errors.email?.message}
        />
        <AccountField
          {...register('password')}
          label="Password"
          type="password"
          placeholder="Enter your password"
          autoComplete="current-password"
          required
          readOnly={isSubmitting}
          error={errors.password?.message}
        />
        <FormError message={errors.root?.message} />
        <Button className="w-full" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </FieldGroup>
    </form>
  );
}
