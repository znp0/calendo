import type { Metadata } from 'next';

import { BookingCalendar } from '@/features/rooms/booking-calendar';

export const metadata: Metadata = { title: 'Calendar | Calendo' };

export default function CalendarPage() {
  return (
    <div className="grid gap-6">
      <h1 className="page-title">Calendar</h1>
      <BookingCalendar />
    </div>
  );
}
