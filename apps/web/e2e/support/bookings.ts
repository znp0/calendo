import { expect } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';

import type { components } from '@/lib/api/schema';

import { csrfHeaders } from './account';

type Room = components['schemas']['RoomDto'];
export type Booking = components['schemas']['BookingDto'];
type CreateBooking = components['schemas']['CreateBookingDto'];

const vietnamToday = Date.now() + 7 * 60 * 60_000;

export function vietnamDate(daysFromToday: number) {
  const date = new Date(vietnamToday);
  date.setUTCDate(date.getUTCDate() + daysFromToday);
  return date.toISOString().slice(0, 10);
}

export function vietnamTime(date: string, time: string) {
  return new Date(`${date}T${time}:00+07:00`).toISOString();
}

export async function findRoom(request: APIRequestContext, name: string) {
  const response = await request.get('/api/v1/rooms', { params: { name } });
  await expect(response).toBeOK();
  const { items }: { items: Room[] } = await response.json();
  const room = items.find((item) => item.name === name);
  if (!room) {
    throw new Error(`Expected room ${name} to be listed.`);
  }
  return room;
}

export async function createReservation(
  request: APIRequestContext,
  data: CreateBooking,
): Promise<Booking> {
  const response = await request.post('/api/v1/bookings', {
    headers: await csrfHeaders(request),
    data,
  });
  expect(response.status()).toBe(201);
  return response.json();
}
