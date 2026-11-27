'use client';

import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import Link from 'next/link';
import { useId, useRef, useState } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FormError, getFormError } from '@/features/account/form-error';
import { BookingCancellationDialog } from '@/features/bookings/booking-cancellation-dialog';
import { BookingEditor } from '@/features/bookings/booking-editor';
import {
  BOOKINGS_QUERY_KEY,
  fetchBookings,
} from '@/features/bookings/bookings-api';
import type {
  Booking,
  BookingListItem,
} from '@/features/bookings/bookings-api';
import {
  formatScheduleRange,
  scheduleStartsInFuture,
} from '@/lib/schedule-time';

const views = [
  { value: 'UPCOMING', label: 'Upcoming', empty: 'No upcoming bookings' },
  { value: 'PAST', label: 'Past', empty: 'No past bookings' },
  { value: 'CANCELLED', label: 'Cancelled', empty: 'No cancelled bookings' },
] as const;
type View = (typeof views)[number];
type BookingAction = 'edit' | 'cancel';
const PAGE_SIZE = 20;

export function MyBookings() {
  const heading = useRef<HTMLHeadingElement>(null);

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 ref={heading} tabIndex={-1} className="page-title">
          My bookings
        </h1>
        <p className="text-sm text-muted-foreground">Vietnam time (UTC+7)</p>
      </header>
      <Tabs defaultValue="UPCOMING" className="min-w-0 gap-6">
        <TabsList
          variant="line"
          aria-label="Booking history"
          className="min-h-11 max-w-full"
        >
          {views.map(({ value, label }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="min-h-11 px-3 sm:px-4"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {views.map((view) => (
          <TabsContent key={view.value} value={view.value}>
            <PersonalBookingList
              view={view}
              getListFocus={() => heading.current}
            />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function PersonalBookingList({
  view,
  getListFocus,
}: {
  view: View;
  getListFocus: () => HTMLElement | null;
}) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<{
    kind: BookingAction;
    booking: BookingListItem;
  } | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [success, setSuccess] = useState<Booking | null>(null);
  const actionTrigger = useRef<HTMLButtonElement>(null);
  const query = {
    scope: 'MINE',
    view: view.value,
    page,
    pageSize: PAGE_SIZE,
  } as const;
  const { data, error, isFetching, isPending, isPlaceholderData, refetch } =
    useQuery({
      queryKey: [...BOOKINGS_QUERY_KEY, query],
      queryFn: ({ signal }) => fetchBookings(query, signal),
      placeholderData: keepPreviousData,
    });
  const loading = isPending || isPlaceholderData;
  const pageCount = data
    ? Math.max(1, Math.ceil(data.total / data.pageSize))
    : 1;
  const pageOutOfRange = !loading && page > pageCount;

  function changePage(nextPage: number) {
    setPage(nextPage);
    getListFocus()?.focus();
  }

  function openDialog(
    kind: BookingAction,
    booking: BookingListItem,
    trigger: HTMLButtonElement,
  ) {
    if (!scheduleStartsInFuture(booking.startsAt)) {
      getListFocus()?.focus();
      void queryClient.invalidateQueries({ queryKey: BOOKINGS_QUERY_KEY });
      return;
    }

    actionTrigger.current = trigger;
    setAction({ kind, booking });
    setSuccess(null);
    setDialogOpen(true);
  }

  const ActionDialog =
    action?.kind === 'cancel' ? BookingCancellationDialog : BookingEditor;

  return (
    <div className="grid gap-4">
      {success && (
        <Alert role="status">
          <AlertTitle>
            {success.status === 'CANCELLED'
              ? 'Booking cancelled'
              : 'Booking updated'}
          </AlertTitle>
          <AlertDescription className="wrap-anywhere">
            <span className="block font-semibold">{success.title}</span>
            <span className="tabular-nums">
              {formatScheduleRange(success)} (UTC+7)
            </span>
          </AlertDescription>
        </Alert>
      )}
      {loading && (
        <div
          role="status"
          aria-label={`Loading ${view.label.toLowerCase()} bookings`}
          className="grid gap-3"
        >
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-36 w-full" />
        </div>
      )}
      {error && (
        <div className="grid justify-items-start gap-3">
          <FormError
            message={getFormError(
              error,
              'Could not load your bookings. Try again.',
            )}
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
      )}
      {!loading && !error && data?.items.length === 0 && (
        <Empty className="min-h-52 border">
          <EmptyHeader>
            <EmptyTitle>
              {pageOutOfRange ? 'No bookings on this page' : view.empty}
            </EmptyTitle>
          </EmptyHeader>
          {pageOutOfRange && (
            <EmptyContent>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => changePage(pageCount)}
              >
                Return to page {pageCount}
              </Button>
            </EmptyContent>
          )}
          {!pageOutOfRange && view.value === 'UPCOMING' && (
            <EmptyContent>
              <Link
                href="/rooms"
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                Find a room
              </Link>
            </EmptyContent>
          )}
        </Empty>
      )}
      {!loading && !error && Boolean(data?.items.length) && (
        <ul role="list" className="grid gap-3">
          {data?.items.map((booking) => (
            <li key={booking.id} className="min-w-0">
              <BookingSummary
                booking={booking}
                onAction={
                  view.value === 'UPCOMING' &&
                  scheduleStartsInFuture(booking.startsAt)
                    ? (kind, trigger) => openDialog(kind, booking, trigger)
                    : undefined
                }
              />
            </li>
          ))}
        </ul>
      )}
      {!error && !pageOutOfRange && (pageCount > 1 || page > 1) && (
        <nav
          aria-label={`${view.label} bookings pagination`}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          <p
            role="status"
            className="text-sm text-muted-foreground tabular-nums"
          >
            Page {page} of {pageCount}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || page === 1}
              onClick={() => changePage(page - 1)}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading || page >= pageCount}
              onClick={() => changePage(page + 1)}
            >
              Next
            </Button>
          </div>
        </nav>
      )}
      {action && (
        <ActionDialog
          booking={action.booking}
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onOpenChangeComplete={(open) => {
            if (!open) {
              setAction(null);
            }
          }}
          finalFocus={() => {
            const trigger = actionTrigger.current;
            if (trigger?.isConnected) {
              return trigger;
            }
            return getListFocus();
          }}
          onSaved={(saved) => {
            if (saved.status === 'CANCELLED' || pageCount > 1) {
              actionTrigger.current = null;
            }
            if (
              saved.status === 'CANCELLED' &&
              page > 1 &&
              data?.items.length === 1
            ) {
              setPage(page - 1);
            }
            setSuccess(saved);
            setDialogOpen(false);
          }}
        />
      )}
    </div>
  );
}

function BookingSummary({
  booking,
  onAction,
}: {
  booking: BookingListItem;
  onAction?: (kind: BookingAction, trigger: HTMLButtonElement) => void;
}) {
  const titleId = useId();
  const cancelled = booking.status === 'CANCELLED';

  return (
    <Card role="article" aria-labelledby={titleId} className="gap-3">
      <CardHeader>
        <CardTitle>
          <h2 id={titleId} className="wrap-anywhere font-semibold">
            {booking.title}
          </h2>
        </CardTitle>
        <CardAction>
          <Badge variant={cancelled ? 'outline' : 'active'}>
            {cancelled ? 'Cancelled' : 'Confirmed'}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <dl className="flex min-w-0 flex-1 basis-96 flex-wrap gap-x-6 gap-y-2">
          <div className="min-w-0">
            <dt className="text-muted-foreground">When</dt>
            <dd className="tabular-nums">{formatScheduleRange(booking)}</dd>
          </div>
          <div className="min-w-0 wrap-anywhere">
            <dt className="text-muted-foreground">Room</dt>
            <dd>
              <Link
                href={`/rooms/${booking.roomId}`}
                className="underline underline-offset-4"
              >
                {booking.room.name}
              </Link>
              {' · '}
              {booking.room.location}
            </dd>
          </div>
          <div className="min-w-0 wrap-anywhere">
            <dt className="text-muted-foreground">Organizer</dt>
            <dd>{booking.organizer.name}</dd>
          </div>
        </dl>
        {onAction && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={(event) => onAction('edit', event.currentTarget)}
            >
              Edit booking
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={(event) => onAction('cancel', event.currentTarget)}
            >
              Cancel booking
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
