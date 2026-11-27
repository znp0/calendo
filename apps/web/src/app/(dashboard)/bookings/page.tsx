import type { Metadata } from 'next';

import { MyBookings } from '@/features/bookings/my-bookings';

export const metadata: Metadata = { title: 'My bookings | Calendo' };

export default function MyBookingsPage() {
  return <MyBookings />;
}
