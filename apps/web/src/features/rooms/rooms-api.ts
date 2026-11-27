import { getCsrfHeaders } from '@/features/account/account-api';
import { createApiClient, readApiData } from '@/lib/api/client';
import type { components, operations } from '@/lib/api/schema';

const api = createApiClient();

export const ROOMS_QUERY_KEY = ['rooms'] as const;
export const ROOM_CALENDARS_QUERY_KEY = [
  ...ROOMS_QUERY_KEY,
  'calendar',
] as const;
export const ROOM_DISCOVERY_QUERY_KEY = [
  ...ROOMS_QUERY_KEY,
  'discovery',
] as const;

type RoomListQuery = NonNullable<
  operations['RoomsController_list']['parameters']['query']
>;
type CalendarQuery =
  operations['RoomsController_calendarAcrossRooms']['parameters']['query'];
export type CreateRoom = components['schemas']['CreateRoomDto'];
export type UpdateRoom = components['schemas']['UpdateRoomDto'];
export type Room = components['schemas']['RoomDto'];
export type CalendarBooking =
  components['schemas']['CalendarDto']['items'][number];

export async function fetchRooms(query: RoomListQuery, signal: AbortSignal) {
  return readApiData(
    await api.GET('/api/v1/rooms', { params: { query }, signal }),
  );
}

export async function fetchRoom(id: string, signal: AbortSignal) {
  return readApiData(
    await api.GET('/api/v1/rooms/{id}', { params: { path: { id } }, signal }),
  );
}

export async function fetchCalendar(
  query: CalendarQuery,
  signal: AbortSignal,
  roomId?: string,
) {
  if (roomId) {
    return readApiData(
      await api.GET('/api/v1/rooms/{id}/calendar', {
        params: { path: { id: roomId }, query },
        signal,
      }),
    );
  }

  return readApiData(
    await api.GET('/api/v1/rooms/calendar', { params: { query }, signal }),
  );
}

export async function createRoom(body: CreateRoom) {
  const headers = await getCsrfHeaders();
  return readApiData(await api.POST('/api/v1/rooms', { headers, body }));
}

export async function updateRoom(id: string, body: UpdateRoom) {
  const headers = await getCsrfHeaders();
  return readApiData(
    await api.PATCH('/api/v1/rooms/{id}', {
      params: { path: { id } },
      headers,
      body,
    }),
  );
}
