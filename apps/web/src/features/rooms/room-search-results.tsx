'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { FormError, getFormError } from '@/features/account/form-error';
import { RoomAppliedFilters } from '@/features/rooms/room-applied-filters';
import { RoomCard } from '@/features/rooms/room-card';
import { RoomSearchForm } from '@/features/rooms/room-search-form';
import {
  parseRoomSearch,
  readRoomSearch,
  roomSearchHref,
  roomSearchPage,
} from '@/features/rooms/room-search-params';
import type { RoomSearch } from '@/features/rooms/room-search-params';
import {
  fetchRooms,
  ROOM_DISCOVERY_QUERY_KEY,
} from '@/features/rooms/rooms-api';
import { formatScheduleRange } from '@/lib/schedule-time';

const PAGE_SIZE = 12;
const numberFormat = new Intl.NumberFormat('en');
const grid =
  'grid grid-cols-1 gap-5 min-[744px]:grid-cols-2 min-[1280px]:grid-cols-3';

export function RoomResultsLoading() {
  return (
    <div role="status" aria-label="Loading rooms" className={grid}>
      {[1, 2, 3].map((item) => (
        <Card key={item} aria-hidden="true" className="min-h-48 px-4">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-10 w-28" />
        </Card>
      ))}
    </div>
  );
}

export function RoomSearchResults() {
  const params = useSearchParams();
  const values = readRoomSearch(params);
  const result = parseRoomSearch(values);
  const page = roomSearchPage(params);
  const hasFilters = result.success
    ? roomSearchHref('/rooms', result.data, 1) !== '/rooms'
    : true;

  return (
    <div className="grid min-w-0 items-start gap-6">
      <RoomSearchForm values={values} hasFilters={hasFilters || page > 1} />
      {result.success && <RoomAppliedFilters filters={result.data} />}
      {result.success ? (
        <RoomResults
          filters={result.data}
          page={page}
          hasFilters={hasFilters}
        />
      ) : (
        <FormError message={result.error.issues[0]?.message} />
      )}
    </div>
  );
}

function RoomResults({
  filters,
  page,
  hasFilters,
}: {
  filters: RoomSearch;
  page: number;
  hasFilters: boolean;
}) {
  const { data, error, isPending, isFetching, refetch } = useQuery({
    queryKey: [...ROOM_DISCOVERY_QUERY_KEY, filters, page],
    queryFn: ({ signal }) =>
      fetchRooms(
        {
          name: filters.name || undefined,
          location: filters.location || undefined,
          minCapacity: filters.minCapacity,
          amenities: filters.amenities,
          startsAt: filters.startsAt,
          endsAt: filters.endsAt,
          page,
          pageSize: PAGE_SIZE,
        },
        signal,
      ),
  });

  if (error) {
    return (
      <div className="grid justify-items-start gap-3">
        <FormError
          message={getFormError(error, 'Could not load rooms. Try again.')}
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isFetching}
          onClick={() => void refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  const pageCount = data ? Math.ceil(data.total / data.pageSize) : 0;
  const pastLastPage = page > 1 && page > pageCount;
  const requestedTime =
    filters.startsAt && filters.endsAt
      ? formatScheduleRange({
          startsAt: filters.startsAt,
          endsAt: filters.endsAt,
        })
      : null;
  let emptyTitle = hasFilters ? 'No matching rooms.' : 'No active rooms.';
  if (requestedTime) {
    emptyTitle = 'No matching rooms available for this time.';
  }
  if (pastLastPage) {
    emptyTitle = 'No rooms on this page.';
  }

  return (
    <section aria-label="Room search results" className="grid min-w-0 gap-4">
      <p role="status" className="text-sm text-muted-foreground tabular-nums">
        {data &&
          `${numberFormat.format(data.total)} ${data.total === 1 ? 'room' : 'rooms'}`}
        {data && requestedTime && ` · ${requestedTime} (UTC+7)`}
      </p>
      {isPending && <RoomResultsLoading />}
      {data && data.items.length > 0 && (
        <ul aria-label="Meeting rooms" className={grid}>
          {data.items.map((room) => (
            <li key={room.id} className="min-w-0">
              <RoomCard
                room={room}
                href={roomSearchHref(`/rooms/${room.id}`, filters, page)}
                availableForRequestedTime={Boolean(requestedTime)}
              />
            </li>
          ))}
        </ul>
      )}
      {data && data.items.length === 0 && (
        <Empty className="min-h-48 border">
          <EmptyHeader>
            <EmptyTitle>{emptyTitle}</EmptyTitle>
            {!pastLastPage && hasFilters && (
              <EmptyDescription>
                Change or clear the filters to search again.
              </EmptyDescription>
            )}
          </EmptyHeader>
        </Empty>
      )}
      {data && (pageCount > 1 || page > 1) && (
        <nav
          aria-label="Room result pages"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"
        >
          <p className="text-sm text-muted-foreground tabular-nums">
            {pastLastPage ? `Page ${page}` : `Page ${page} of ${pageCount}`}
          </p>
          <div className="flex flex-wrap gap-2">
            {page > 1 && (
              <Link
                href={roomSearchHref(
                  '/rooms',
                  filters,
                  Math.max(1, Math.min(page - 1, pageCount)),
                )}
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                Previous
              </Link>
            )}
            {page < pageCount && (
              <Link
                href={roomSearchHref('/rooms', filters, page + 1)}
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                Next
              </Link>
            )}
          </div>
        </nav>
      )}
    </section>
  );
}
