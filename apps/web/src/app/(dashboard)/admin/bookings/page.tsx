import type { Metadata } from 'next';

import { BookingAdministration } from '@/features/bookings/booking-administration';

export const metadata: Metadata = { title: 'All bookings | Calendo' };

export default function AdminBookingsPage() {
  return <BookingAdministration />;
}
