'use client';

import { useRef, useState } from 'react';

import { AdminRequired } from '@/components/shell/admin-required';
import { useSession } from '@/features/account/session-provider';
import { BookingFilterForm } from '@/features/bookings/booking-filters';
import { BookingList } from '@/features/bookings/booking-list';
import type { BookingFilters } from '@/features/bookings/bookings-api';

export function BookingAdministration() {
  const { user } = useSession();
  if (user.role !== 'ADMIN') {
    return <AdminRequired />;
  }

  return <OrganizationBookings />;
}

function OrganizationBookings() {
  const heading = useRef<HTMLHeadingElement>(null);
  const [filters, setFilters] = useState<BookingFilters>({ view: 'ALL' });
  const isFiltered =
    filters.view !== 'ALL' || filters.roomId || filters.organizerId;

  return (
    <section
      aria-labelledby="all-bookings-title"
      className="grid min-w-0 gap-6"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          ref={heading}
          tabIndex={-1}
          id="all-bookings-title"
          className="text-[1.3125rem] leading-[1.43] font-bold"
        >
          All bookings
        </h2>
        <p className="text-sm text-muted-foreground">Vietnam time (UTC+7)</p>
      </header>
      <BookingFilterForm filters={filters} onApply={setFilters} />
      <BookingList
        key={JSON.stringify([
          filters.view,
          filters.roomId,
          filters.organizerId,
        ])}
        scope="ALL"
        filters={filters}
        label="Organization bookings"
        emptyTitle={
          isFiltered ? 'No bookings match your filters' : 'No bookings yet'
        }
        getListFocus={() => heading.current}
      />
    </section>
  );
}
