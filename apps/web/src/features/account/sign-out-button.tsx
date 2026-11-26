'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { signOut } from '@/features/account/account-api';
import { getFormError } from '@/features/account/form-error';
import { useSession } from '@/features/account/session-provider';
import { ApiError } from '@/lib/api/client';

export function SignOutButton() {
  const { endSession } = useSession();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function handleSignOut() {
    setPending(true);
    setError(undefined);
    try {
      await signOut();
      endSession('signed-out');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        endSession('expired');
        return;
      }
      setError(getFormError(error, 'Could not sign out. Try again.'));
      setPending(false);
    }
  }

  return (
    <div className="flex shrink-0 flex-col gap-1">
      <Button
        variant="outline"
        size="sm"
        type="button"
        onClick={handleSignOut}
        disabled={pending}
      >
        {pending ? 'Signing out…' : 'Sign out'}
      </Button>
      {error && (
        <p role="alert" className="max-w-56 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
