import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Skeleton } from '@/components/ui/skeleton';
import {
  AdminOverview,
  AdminRequired,
} from '@/features/account/admin-overview';
import { getServerSession } from '@/features/account/server-session';

export const metadata: Metadata = { title: 'Administration | Calendo' };

async function AdminContent() {
  const session = await getServerSession();
  if (session.status !== 'authenticated') {
    return null;
  }

  if (session.user.role !== 'ADMIN') {
    return <AdminRequired />;
  }

  return <AdminOverview />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<Skeleton className="h-44 max-w-md" />}>
      <AdminContent />
    </Suspense>
  );
}
