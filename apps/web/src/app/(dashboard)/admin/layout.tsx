import { Suspense } from 'react';
import type { ReactNode } from 'react';

import { AdminNavigation } from '@/components/shell/admin-navigation';
import { AdminRequired } from '@/components/shell/admin-required';
import { Skeleton } from '@/components/ui/skeleton';
import { getServerSession } from '@/features/account/server-session';

async function AdminContent({ children }: { children: ReactNode }) {
  const session = await getServerSession();
  if (session.status !== 'authenticated') {
    return null;
  }

  if (session.user.role !== 'ADMIN') {
    return <AdminRequired />;
  }

  return (
    <div className="grid gap-6">
      <header className="page-intro">
        <div>
          <h1 className="page-title">Administration</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Manage the people, rooms, and meetings in your workspace.
          </p>
        </div>
      </header>
      <AdminNavigation />
      {children}
    </div>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Skeleton className="h-44 max-w-md" />}>
      <AdminContent>{children}</AdminContent>
    </Suspense>
  );
}
