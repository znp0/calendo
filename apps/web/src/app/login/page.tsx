import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { AppFrame, GuestHeader } from '@/components/shell/app-frame';
import { SessionLoading } from '@/components/shell/session-loading';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { LoginForm } from '@/features/account/login-form';
import { getServerSession } from '@/features/account/server-session';

export const metadata: Metadata = { title: 'Sign in | Calendo' };

interface LoginPageProps {
  searchParams: Promise<{ notice?: string | string[] }>;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const [session, { notice }] = await Promise.all([
    getServerSession(),
    searchParams,
  ]);
  if (session.status === 'authenticated') {
    redirect('/');
  }

  let message: string | undefined;
  if (notice === 'password-changed') {
    message = 'Password changed. Sign in with your new password.';
  } else if (notice === 'expired' || session.status === 'expired') {
    message = 'Your session expired. Sign in to continue.';
  }

  return (
    <AppFrame>
      <GuestHeader />
      <main
        id="main-content"
        tabIndex={-1}
        className="grid flex-1 place-items-center px-4 py-8 sm:px-6 sm:py-16"
      >
        <Card className="w-full max-w-md">
          <CardHeader>
            <h1 className="page-title">Sign in</h1>
            <p className="text-body">Use your work email to access Calendo.</p>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {message && (
              <Alert role="status">
                <AlertDescription>{message}</AlertDescription>
              </Alert>
            )}
            <LoginForm />
          </CardContent>
        </Card>
      </main>
    </AppFrame>
  );
}

export default function LoginPage(props: LoginPageProps) {
  return (
    <Suspense fallback={<SessionLoading />}>
      <LoginContent {...props} />
    </Suspense>
  );
}
