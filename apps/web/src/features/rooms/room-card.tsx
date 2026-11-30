import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import Location01Icon from '@hugeicons/core-free-icons/Location01Icon';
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
      <CardHeader>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
            <HugeiconsIcon
              icon={Location01Icon}
              className="size-4 shrink-0"
              aria-hidden="true"
            />
            <span className="wrap-anywhere">{room.location}</span>
          </p>
          <RoomStatus status={room.status} />
        </div>
        <CardTitle>
          <h2 className="wrap-anywhere">{room.name}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5">
        <dl>
          <div className="flex items-baseline gap-2">
            <dt className="sr-only">Capacity</dt>
            <dd className="flex items-baseline gap-2">
              <span className="text-[1.75rem] leading-none font-semibold tracking-tight tabular-nums">
                {numbers.format(room.capacity)}
              </span>
              <span className="text-sm text-muted-foreground">
                {room.capacity === 1 ? 'seat' : 'seats'}
              </span>
            </dd>
          </div>
        </dl>
        {availableForRequestedTime && (
          <Badge variant="active">Available for selected time</Badge>
        )}
        {room.amenities.length > 0 ? (
          <ul
            aria-label="Amenities"
            className="flex flex-wrap gap-2 wrap-anywhere"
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
        ) : (
          <p className="text-sm text-muted-foreground">No amenities listed.</p>
        )}
      </CardContent>
      <CardFooter className="mt-auto justify-end">
        <Link
          href={href}
          className={buttonVariants({ variant: 'ghost', size: 'sm' })}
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
