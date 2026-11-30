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
      <header className="page-intro">
        <div>
          <h1 className="page-title">Rooms</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Search rooms by floor, capacity, amenities, and availability.
          </p>
        </div>
      </header>
      <Suspense fallback={<RoomResultsLoading />}>
        <RoomSearchResults />
      </Suspense>
    </div>
  );
}
