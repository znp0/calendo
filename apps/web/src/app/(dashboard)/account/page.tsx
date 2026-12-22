import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { AccountProfile } from '@/features/account/account-profile';
import { ChangePasswordForm } from '@/features/account/change-password-form';
import { SsoConnection } from '@/features/account/sso-connection';

export const metadata: Metadata = { title: 'Account | Calendo' };

interface AccountPageProps {
  searchParams: Promise<{ notice?: string | string[] }>;
}

async function AccountSsoSettings({ searchParams }: AccountPageProps) {
  const { notice } = await searchParams;
  return <SsoConnection notice={notice} />;
}

export default function AccountPage({ searchParams }: AccountPageProps) {
  return (
    <div className="grid max-w-5xl gap-8">
      <header className="page-intro">
        <div>
          <h1 className="page-title">Account</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your workspace profile and sign-in settings.
          </p>
        </div>
      </header>
      <div className="grid items-start gap-6 min-[744px]:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="grid gap-6">
          <AccountProfile />
          <Suspense fallback={<p role="status">Loading SSO settings…</p>}>
            <AccountSsoSettings searchParams={searchParams} />
          </Suspense>
        </div>
        <Card>
          <CardHeader>
            <h2 className="text-[1.3125rem] leading-[1.43] font-bold">
              Change password
            </h2>
            <p className="text-sm text-muted-foreground">
              Changing your password signs you out of all sessions.
            </p>
          </CardHeader>
          <CardContent>
            <ChangePasswordForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
