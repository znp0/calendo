import type { Metadata } from 'next';
import { Suspense } from 'react';

import {
  RoomSearchResults,
  RoomResultsLoading,
} from '@/features/rooms/room-search-results';

export const metadata: Metadata = { title: 'Rooms | Calendo' };

export default function RoomsPage() {
  return (
    <div className="grid gap-6">
      <h1 className="page-title">Rooms</h1>
      <Suspense fallback={<RoomResultsLoading />}>
        <RoomSearchResults />
      </Suspense>
    </div>
  );
}
