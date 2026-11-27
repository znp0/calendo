import { getCsrfHeaders } from '@/features/account/account-api';
import { createApiClient, readApiData } from '@/lib/api/client';
import type { components, operations } from '@/lib/api/schema';

const api = createApiClient();

export const BOOKINGS_QUERY_KEY = ['bookings'] as const;
export type Booking = components['schemas']['BookingDto'];
export type BookingListItem = components['schemas']['BookingListItemDto'];
export type UpdateBooking = components['schemas']['UpdateBookingDto'];
type BookingListQuery = NonNullable<
  operations['BookingsController_list']['parameters']['query']
>;
export type BookingFilters = Pick<
  BookingListQuery,
  'roomId' | 'organizerId'
> & {
  view: NonNullable<BookingListQuery['view']>;
};

export async function fetchBookings(
  query: BookingListQuery,
  signal: AbortSignal,
) {
  return readApiData(
    await api.GET('/api/v1/bookings', { params: { query }, signal }),
  );
}

export async function createBooking(
  body: components['schemas']['CreateBookingDto'],
) {
  const headers = await getCsrfHeaders();
  return readApiData(await api.POST('/api/v1/bookings', { headers, body }));
}

export async function updateBooking(id: string, body: UpdateBooking) {
  const headers = await getCsrfHeaders();
  return readApiData(
    await api.PATCH('/api/v1/bookings/{id}', {
      params: { path: { id } },
      headers,
      body,
    }),
  );
}

export async function cancelBooking(id: string) {
  const headers = await getCsrfHeaders();
  return readApiData(
    await api.POST('/api/v1/bookings/{id}/cancel', {
      params: { path: { id } },
      headers,
    }),
  );
}
