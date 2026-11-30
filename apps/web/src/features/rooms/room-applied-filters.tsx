import Cancel01Icon from '@hugeicons/core-free-icons/Cancel01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { roomSearchHref } from '@/features/rooms/room-search-params';
import type { RoomSearch } from '@/features/rooms/room-search-params';
import { formatScheduleRange } from '@/lib/schedule-time';

export function RoomAppliedFilters({ filters }: { filters: RoomSearch }) {
  const chips: { key: string; label: string; href: string }[] = [];
  if (filters.name) {
    chips.push({
      key: 'name',
      label: `Room: ${filters.name}`,
      href: roomSearchHref('/rooms', { ...filters, name: '' }, 1),
    });
  }
  if (filters.minCapacity) {
    chips.push({
      key: 'capacity',
      label: `${filters.minCapacity}+ seats`,
      href: roomSearchHref('/rooms', { ...filters, minCapacity: undefined }, 1),
    });
  }
  if (filters.startsAt && filters.endsAt) {
    chips.push({
      key: 'time',
      label: `${formatScheduleRange({ startsAt: filters.startsAt, endsAt: filters.endsAt })} (UTC+7)`,
      href: roomSearchHref(
        '/rooms',
        { ...filters, startsAt: undefined, endsAt: undefined },
        1,
      ),
    });
  }
  if (filters.location) {
    chips.push({
      key: 'floor',
      label: `Floor: ${filters.location}`,
      href: roomSearchHref('/rooms', { ...filters, location: '' }, 1),
    });
  }
  for (const amenity of filters.amenities) {
    chips.push({
      key: `amenity:${amenity}`,
      label: amenity,
      href: roomSearchHref(
        '/rooms',
        {
          ...filters,
          amenities: filters.amenities.filter((value) => value !== amenity),
        },
        1,
      ),
    });
  }
  if (!chips.length) {
    return null;
  }
  return (
    <ul
      aria-label="Applied room filters"
      className="flex min-w-0 flex-wrap gap-2"
    >
      {chips.map((chip) => (
        <li key={chip.key} className="min-w-0 max-w-full">
          <Link
            href={chip.href}
            scroll={false}
            aria-label={`Remove filter: ${chip.label}`}
            className={buttonVariants({
              variant: 'secondary',
              size: 'sm',
              className: 'max-w-full whitespace-normal wrap-anywhere',
            })}
          >
            <span className="min-w-0">{chip.label}</span>
            <HugeiconsIcon
              icon={Cancel01Icon}
              aria-hidden="true"
              data-icon="inline-end"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
