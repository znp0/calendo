'use client';

import { useQuery } from '@tanstack/react-query';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from '@/components/ui/card';
import { fetchSsoSettings } from '@/features/account/sso-api';
import { SsoButton } from '@/features/account/sso-button';
import { getSsoNotice } from '@/features/account/sso-notice';

export function SsoConnection({ notice }: { notice?: string | string[] }) {
  const settings = useQuery({
    queryKey: ['account', 'sso'],
    queryFn: ({ signal }) => fetchSsoSettings(signal),
  });
  const message = getSsoNotice(notice);
  if (settings.data && !settings.data.enabled) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="text-[1.3125rem] leading-[1.43] font-bold">
          Single sign-on
        </h2>
        <CardDescription>
          Connect your central login to sign in to Calendo using SSO.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {message && (
          <Alert
            variant={notice === 'sso-connected' ? 'default' : 'destructive'}
            role={notice === 'sso-connected' ? 'status' : 'alert'}
          >
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}
        {settings.isPending && <p role="status">Loading SSO settings…</p>}
        {settings.isError && (
          <>
            <Alert variant="destructive">
              <AlertDescription>Could not load SSO settings.</AlertDescription>
            </Alert>
            <Button
              type="button"
              variant="outline"
              onClick={() => settings.refetch()}
            >
              Try again
            </Button>
          </>
        )}
        {settings.data?.enabled &&
          (settings.data.connected ? (
            <p role="status">
              SSO is connected. Your Calendo password also remains available.
            </p>
          ) : (
            <SsoButton linking />
          ))}
      </CardContent>
    </Card>
  );
}
