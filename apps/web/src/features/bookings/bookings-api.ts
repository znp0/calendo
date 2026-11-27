import { getCsrfHeaders } from '@/features/account/account-api';
import { createApiClient, readApiData } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

const api = createApiClient();

export const BOOKINGS_QUERY_KEY = ['bookings'] as const;
export type Booking = components['schemas']['BookingDto'];

export async function createBooking(
  body: components['schemas']['CreateBookingDto'],
) {
  const headers = await getCsrfHeaders();
  return readApiData(await api.POST('/api/v1/bookings', { headers, body }));
}
