import type { Metadata } from 'next';

import { BookingCalendar } from '@/features/rooms/booking-calendar';

export const metadata: Metadata = { title: 'Calendar | Calendo' };

export default function CalendarPage() {
  return (
    <div className="grid gap-6">
      <header className="page-intro">
        <div>
          <h1 className="page-title">Calendar</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            See what is booked and find time to meet.
          </p>
        </div>
      </header>
      <BookingCalendar />
    </div>
  );
}
