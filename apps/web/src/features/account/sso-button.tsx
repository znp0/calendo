'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { FormError, getFormError } from '@/features/account/form-error';
import { startSso } from '@/features/account/sso-api';

export function SsoButton({ linking = false }: { linking?: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  let label = 'Sign in with SSO';
  if (linking) {
    label = 'Connect SSO';
  }
  if (pending) {
    label = 'Opening SSO…';
  }

  async function start() {
    setPending(true);
    setError(undefined);
    try {
      await startSso(linking);
    } catch (error) {
      setError(getFormError(error, 'SSO is unavailable. Try again later.'));
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-4" aria-busy={pending}>
      <Button
        type="button"
        variant="outline"
        disabled={pending}
        onClick={start}
      >
        {label}
      </Button>
      <FormError message={error} />
    </div>
  );
}
