import type { QueryClient } from '@tanstack/react-query';

import { BOOKINGS_QUERY_KEY } from '@/features/bookings/bookings-api';
import {
  ROOM_CALENDARS_QUERY_KEY,
  ROOM_DISCOVERY_QUERY_KEY,
} from '@/features/rooms/rooms-api';
import { ApiError } from '@/lib/api/client';

export function refreshBookingAvailability(client: QueryClient) {
  void client.invalidateQueries({ queryKey: ROOM_CALENDARS_QUERY_KEY });
  void client.invalidateQueries({ queryKey: ROOM_DISCOVERY_QUERY_KEY });
}

export function refreshBookingViews(client: QueryClient) {
  refreshBookingAvailability(client);
  void client.invalidateQueries({ queryKey: BOOKINGS_QUERY_KEY });
}

export function bookingChangedElsewhere(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.code === 'BOOKING_STARTED' || error.code === 'BOOKING_CANCELLED')
  );
}
