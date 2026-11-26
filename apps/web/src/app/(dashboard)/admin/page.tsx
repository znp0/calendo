import type { Metadata } from 'next';

import { UserManagement } from '@/features/admin-users/user-management';

export const metadata: Metadata = { title: 'Administration | Calendo' };

export default function AdminPage() {
  return <UserManagement />;
}
