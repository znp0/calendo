'use client';

import { useRef } from 'react';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BookingList } from '@/features/bookings/booking-list';

const views = [
  { value: 'UPCOMING', label: 'Upcoming', empty: 'No upcoming bookings' },
  { value: 'PAST', label: 'Past', empty: 'No past bookings' },
  { value: 'CANCELLED', label: 'Cancelled', empty: 'No cancelled bookings' },
] as const;

export function MyBookings() {
  const heading = useRef<HTMLHeadingElement>(null);

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 ref={heading} tabIndex={-1} className="page-title">
          My bookings
        </h1>
        <p className="text-sm text-muted-foreground">Vietnam time (UTC+7)</p>
      </header>
      <Tabs defaultValue="UPCOMING" className="min-w-0 gap-6">
        <TabsList
          variant="line"
          aria-label="Booking history"
          className="min-h-11 max-w-full"
        >
          {views.map(({ value, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="min-h-11 px-3 sm:px-4"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {views.map((view) => (
          <TabsContent key={view.value} value={view.value}>
            <BookingList
              scope="MINE"
              filters={{ view: view.value }}
              label={`${view.label} bookings`}
              emptyTitle={view.empty}
              getListFocus={() => heading.current}
            />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
