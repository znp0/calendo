import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { signIn } from '@/features/account/account-api';
import { LoginForm } from '@/features/account/login-form';
import { ApiError } from '@/lib/api/client';

vi.mock('@/features/account/account-api', () => ({ signIn: vi.fn() }));

describe('sign-in form', () => {
  it('labels fields and shows validation before sending a request', async () => {
    render(<LoginForm />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByText('Enter a valid email address.'),
    ).toBeVisible();
    expect(screen.getByText('Enter your password.')).toBeVisible();
    expect(screen.getByLabelText('Work email')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(signIn).not.toHaveBeenCalled();
  });

  it('shows a rejected sign-in and keeps the email available for retry', async () => {
    vi.mocked(signIn).mockRejectedValueOnce(
      new ApiError(401, { message: 'Invalid email or password.' }),
    );
    render(<LoginForm />);
    const email = screen.getByLabelText('Work email');
    fireEvent.change(email, { target: { value: 'an@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'disposable test password' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Invalid email or password.',
    );
    expect(email).toHaveValue('an@example.test');
  });
});
