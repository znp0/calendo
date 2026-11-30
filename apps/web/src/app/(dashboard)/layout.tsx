import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import type { ReactNode } from 'react';

import { AppFrame, GuestHeader } from '@/components/shell/app-frame';
import { DashboardHeader } from '@/components/shell/dashboard-header';
import { SessionLoading } from '@/components/shell/session-loading';
import { Button } from '@/components/ui/button';
import { getServerSession } from '@/features/account/server-session';
import { SessionProvider } from '@/features/account/session-provider';

async function ProtectedShell({ children }: { children: ReactNode }) {
  const session = await getServerSession();

  if (session.status === 'unavailable') {
    return (
      <AppFrame>
        <GuestHeader />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-8 sm:px-6 sm:py-12"
        >
          <h1 className="page-title">Could not check your session</h1>
          <form method="get">
            <Button variant="outline" type="submit">
              Try again
            </Button>
          </form>
        </main>
      </AppFrame>
    );
  }

  if (session.status !== 'authenticated') {
    redirect(session.status === 'expired' ? '/login?notice=expired' : '/login');
  }

  return (
    <SessionProvider
      key={`${session.user.id}:${session.user.role}`}
      user={session.user}
    >
      <AppFrame>
        <div className="flex flex-1 flex-col min-[960px]:pl-60">
          <DashboardHeader />
          <div className="min-w-0 flex-1">
            <div className="hidden min-h-20 items-center justify-between gap-4 border-b border-border px-8 text-sm min-[960px]:flex">
              <span className="font-medium">Meeting workspace</span>
              <span className="text-muted-foreground">
                Vietnam time · UTC+7
              </span>
            </div>
            <main
              id="main-content"
              tabIndex={-1}
              className="mx-auto w-full min-w-0 max-w-7xl px-4 py-8 sm:px-8 sm:py-10 min-[1440px]:px-12"
            >
              {children}
            </main>
          </div>
        </div>
      </AppFrame>
    </SessionProvider>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<SessionLoading />}>
      <ProtectedShell>{children}</ProtectedShell>
    </Suspense>
  );
}
