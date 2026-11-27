import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import Location01Icon from '@hugeicons/core-free-icons/Location01Icon';
import UserMultiple02Icon from '@hugeicons/core-free-icons/UserMultiple02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { RoomStatus } from '@/features/rooms/room-status';
import type { Room } from '@/features/rooms/rooms-api';

const numbers = new Intl.NumberFormat('en');
const amenityPreviewSize = 3;

export function RoomCard({
  room,
  href,
  availableForRequestedTime,
}: {
  room: Room;
  href: string;
  availableForRequestedTime: boolean;
}) {
  const remaining = room.amenities.length - amenityPreviewSize;

  return (
    <Card className="h-full min-w-0">
      <CardHeader className="flex flex-wrap items-start justify-between gap-2">
        <CardTitle className="min-w-0 wrap-anywhere">
          <h2>{room.name}</h2>
        </CardTitle>
        <RoomStatus status={room.status} />
      </CardHeader>
      <CardContent className="grid gap-4">
        {availableForRequestedTime && (
          <Badge variant="outline">Available for selected time</Badge>
        )}
        <dl className="flex flex-wrap gap-x-4 gap-y-2 text-body">
          <div className="min-w-0">
            <dt className="sr-only">Floor</dt>
            <dd className="flex items-start gap-1.5 wrap-anywhere">
              <HugeiconsIcon
                icon={Location01Icon}
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>{room.location}</span>
            </dd>
          </div>
          <div>
            <dt className="sr-only">Capacity</dt>
            <dd className="flex items-start gap-1.5 tabular-nums">
              <HugeiconsIcon
                icon={UserMultiple02Icon}
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                {numbers.format(room.capacity)}{' '}
                {room.capacity === 1 ? 'seat' : 'seats'}
              </span>
            </dd>
          </div>
        </dl>
        {room.amenities.length > 0 && (
          <ul
            aria-label="Amenities"
            className="flex flex-wrap gap-1.5 wrap-anywhere"
          >
            {room.amenities
              .slice(0, amenityPreviewSize)
              .map((amenity, index) => (
                <li key={`${index}-${amenity}`} className="min-w-0">
                  <Badge
                    variant="secondary"
                    className="max-w-full whitespace-normal"
                  >
                    {amenity}
                  </Badge>
                </li>
              ))}
            {remaining > 0 && (
              <li>
                <Badge variant="outline">+{remaining} more</Badge>
              </li>
            )}
          </ul>
        )}
      </CardContent>
      <CardFooter className="mt-auto">
        <Link
          href={href}
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
          aria-label={`View details for ${room.name}`}
        >
          View details
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            aria-hidden="true"
            data-icon="inline-end"
          />
        </Link>
      </CardFooter>
    </Card>
  );
}
