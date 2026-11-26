import type { Metadata } from 'next';

import { RoomManagement } from '@/features/admin-rooms/room-management';

export const metadata: Metadata = { title: 'Room management | Calendo' };

export default function AdminRoomsPage() {
  return <RoomManagement />;
}
