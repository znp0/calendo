import { z } from 'zod';

import { optionalScheduleRange, scheduleInputValue } from '@/lib/schedule-time';

function roomLabel(message: string) {
  return z
    .string()
    .trim()
    .refine(
      (value) => Array.from(value).length <= 128 && !value.includes('\0'),
      message,
    );
}

const capacityMessage = 'Enter a whole number from 1 to 2,147,483,647.';
const schema = optionalScheduleRange.safeExtend({
  name: roomLabel('Enter a room name with up to 128 characters.'),
  location: roomLabel('Enter a floor with up to 128 characters.'),
  minCapacity: z
    .string()
    .trim()
    .transform((value) => (value === '' ? undefined : value))
    .pipe(
      z
        .string()
        .regex(/^\d+$/u, capacityMessage)
        .transform(Number)
        .pipe(
          z
            .number()
            .int(capacityMessage)
            .min(1, capacityMessage)
            .max(2_147_483_647, capacityMessage),
        )
        .optional(),
    ),
  amenities: z
    .array(roomLabel('Enter up to 128 characters per amenity.'))
    .transform((labels) => [...new Set(labels.filter(Boolean))])
    .pipe(z.array(z.string()).max(50, 'Enter up to 50 amenities.')),
});

export type RoomSearch = z.output<typeof schema>;
type SearchParams = Pick<URLSearchParams, 'get' | 'getAll'>;

export function readRoomSearch(params: SearchParams): z.input<typeof schema> {
  return {
    name: params.get('name') ?? '',
    location: params.get('location') ?? '',
    minCapacity: params.get('minCapacity') ?? '',
    amenities: params.getAll('amenities'),
    startsAt: params.get('startsAt') ?? '',
    endsAt: params.get('endsAt') ?? '',
  };
}

export function parseRoomSearch(values: z.input<typeof schema>) {
  return schema.safeParse(values);
}

export function roomSearchPage(params: SearchParams) {
  const page = Number(params.get('page') ?? '1');
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function roomSearchHref(
  path: '/rooms' | `/rooms/${string}`,
  filters: RoomSearch,
  page: number,
) {
  const params = new URLSearchParams();
  if (filters.name) {
    params.set('name', filters.name);
  }
  if (filters.location) {
    params.set('location', filters.location);
  }
  if (filters.minCapacity !== undefined) {
    params.set('minCapacity', String(filters.minCapacity));
  }
  for (const amenity of filters.amenities) {
    params.append('amenities', amenity);
  }
  if (filters.startsAt && filters.endsAt) {
    params.set('startsAt', scheduleInputValue(filters.startsAt));
    params.set('endsAt', scheduleInputValue(filters.endsAt));
  }
  if (page > 1) {
    params.set('page', String(page));
  }

  const search = params.toString();
  return search ? `${path}?${search}` : path;
}
