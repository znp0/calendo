import type { Metadata } from 'next';
import { Suspense } from 'react';

import { RoomDetail, RoomDetailLoading } from '@/features/rooms/room-detail';

export const metadata: Metadata = { title: 'Room details | Calendo' };

export default function RoomPage() {
  return (
    <Suspense fallback={<RoomDetailLoading />}>
      <RoomDetail />
    </Suspense>
  );
}
