'use client';

import ArrowLeft01Icon from '@hugeicons/core-free-icons/ArrowLeft01Icon';
import CheckmarkCircle02Icon from '@hugeicons/core-free-icons/CheckmarkCircle02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useId } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { FormError, getFormError } from '@/features/account/form-error';
import { BookingCalendar } from '@/features/rooms/booking-calendar';
import {
  parseRoomSearch,
  readRoomSearch,
  roomSearchHref,
  roomSearchPage,
} from '@/features/rooms/room-search-params';
import { RoomStatus } from '@/features/rooms/room-status';
import { fetchRoom, ROOMS_QUERY_KEY } from '@/features/rooms/rooms-api';
import type { Room } from '@/features/rooms/rooms-api';
import { ApiError } from '@/lib/api/client';

const numberFormat = new Intl.NumberFormat('en');

export function RoomDetailLoading() {
  return (
    <div role="status" aria-label="Loading room details" className="grid gap-5">
      <Skeleton className="h-11 w-36" />
      <Skeleton className="h-7 w-1/2" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

export function RoomDetail() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const filters = parseRoomSearch(readRoomSearch(params));
  const back = filters.success
    ? roomSearchHref('/rooms', filters.data, roomSearchPage(params))
    : '/rooms';
  const requested =
    filters.success && filters.data.startsAt && filters.data.endsAt
      ? { startsAt: filters.data.startsAt, endsAt: filters.data.endsAt }
      : null;
  const { data, error, isPending, isFetching, refetch } = useQuery({
    queryKey: [...ROOMS_QUERY_KEY, 'detail', id],
    queryFn: ({ signal }) => fetchRoom(id, signal),
  });
  const missing =
    error instanceof ApiError && (error.status === 404 || error.status === 400);

  return (
    <div className="grid min-w-0 gap-6">
      <Link
        href={back}
        className={buttonVariants({
          variant: 'outline',
          size: 'sm',
          className: 'justify-self-start',
        })}
      >
        <HugeiconsIcon
          icon={ArrowLeft01Icon}
          aria-hidden="true"
          data-icon="inline-start"
        />
        Back to rooms
      </Link>
      {isPending && <RoomDetailLoading />}
      {missing && (
        <Empty className="min-h-48 border">
          <EmptyHeader>
            <EmptyTitle role="heading" aria-level={1}>
              Room not found
            </EmptyTitle>
            <EmptyDescription>
              Return to the room list to find another room.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {error && !missing && (
        <div className="grid justify-items-start gap-3">
          <FormError
            message={getFormError(
              error,
              'Could not load room details. Try again.',
            )}
          />
          <Button
            variant="outline"
            size="sm"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            Try again
          </Button>
        </div>
      )}
      {data && !error && (
        <>
          <RoomProfile room={data} />
          <BookingCalendar
            key={`${data.id}:${requested?.startsAt}:${requested?.endsAt}`}
            room={data}
            requested={requested}
          />
        </>
      )}
    </div>
  );
}

function RoomProfile({ room }: { room: Room }) {
  const titleId = useId();

  return (
    <article aria-labelledby={titleId} className="grid gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1
          id={titleId}
          className="wrap-anywhere text-[1.375rem] leading-[1.4] font-medium tracking-[-0.02em]"
        >
          {room.name}
        </h1>
        <RoomStatus status={room.status} />
        {room.status === 'INACTIVE' && (
          <p className="text-sm text-body">
            This room is closed to new bookings.
          </p>
        )}
      </header>
      <div className="grid items-start gap-4 min-[744px]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Room information</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-4">
              <div className="min-w-0">
                <dt className="text-muted-foreground">Floor</dt>
                <dd className="wrap-anywhere font-semibold">{room.location}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-muted-foreground">Capacity</dt>
                <dd className="wrap-anywhere font-semibold tabular-nums">
                  {numberFormat.format(room.capacity)}{' '}
                  {room.capacity === 1 ? 'seat' : 'seats'}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Amenities</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {room.amenities.length ? (
              <ul className="divide-y divide-border">
                {room.amenities.map((amenity, index) => (
                  <li
                    key={`${index}-${amenity}`}
                    className="flex items-start gap-3 py-3 text-base first:pt-0 last:pb-0"
                  >
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      aria-hidden="true"
                      className="mt-0.5 size-5 shrink-0"
                    />
                    <span className="min-w-0 wrap-anywhere">{amenity}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">No amenities listed.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </article>
  );
}
