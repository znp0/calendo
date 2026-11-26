import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Skeleton } from '@/components/ui/skeleton';
import { getServerSession } from '@/features/account/server-session';
import { AdminRequired } from '@/features/admin-users/admin-required';
import { UserManagement } from '@/features/admin-users/user-management';

export const metadata: Metadata = { title: 'Administration | Calendo' };

async function AdminContent() {
  const session = await getServerSession();
  if (session.status !== 'authenticated') {
    return null;
  }

  if (session.user.role !== 'ADMIN') {
    return <AdminRequired />;
  }

  return <UserManagement />;
}

export default function AdminPage() {
  return (
    <Suspense fallback={<Skeleton className="h-44 max-w-md" />}>
      <AdminContent />
    </Suspense>
  );
}
