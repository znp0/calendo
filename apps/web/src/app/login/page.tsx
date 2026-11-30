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
        className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-4 py-10 sm:px-8 sm:py-16 min-[960px]:grid-cols-2 min-[960px]:gap-20"
      >
        <section
          className="hidden min-[960px]:grid min-[960px]:gap-8"
          aria-labelledby="welcome-heading"
        >
          <div>
            <h2
              id="welcome-heading"
              className="max-w-md text-4xl leading-tight font-semibold tracking-tight"
            >
              Meeting room booking
            </h2>
            <p className="mt-5 max-w-sm text-base leading-7 text-muted-foreground">
              Check room availability, book a meeting, and manage your
              reservations.
            </p>
          </div>
        </section>
        <Card className="w-full max-w-md justify-self-center">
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
