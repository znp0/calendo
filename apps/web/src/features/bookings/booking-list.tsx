import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import Link from 'next/link';
import { useRef, useState } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { FormError, getFormError } from '@/features/account/form-error';
import { BookingCancellationDialog } from '@/features/bookings/booking-cancellation-dialog';
import { BookingEditor } from '@/features/bookings/booking-editor';
import { BookingRecords } from '@/features/bookings/booking-records';
import type { BookingAction } from '@/features/bookings/booking-records';
import {
  BOOKINGS_QUERY_KEY,
  fetchBookings,
} from '@/features/bookings/bookings-api';
import type {
  Booking,
  BookingFilters,
  BookingListItem,
} from '@/features/bookings/bookings-api';
import {
  formatScheduleRange,
  scheduleStartsInFuture,
} from '@/lib/schedule-time';

const PAGE_SIZE = 20;

export function BookingList({
  scope,
  filters,
  label,
  emptyTitle,
  getListFocus,
}: {
  scope: 'MINE' | 'ALL';
  filters: BookingFilters;
  label: string;
  emptyTitle: string;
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
    scope,
    ...filters,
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
    if (
      booking.status !== 'CONFIRMED' ||
      !scheduleStartsInFuture(booking.startsAt)
    ) {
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
          aria-label={`Loading ${label.toLowerCase()}`}
          className="grid gap-3"
        >
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      )}
      {error && (
        <div className="grid justify-items-start gap-3">
          <FormError
            message={getFormError(error, 'Could not load bookings. Try again.')}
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
              {pageOutOfRange ? 'No bookings on this page' : emptyTitle}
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
          {!pageOutOfRange &&
            scope === 'MINE' &&
            filters.view === 'UPCOMING' && (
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
      {!loading && !error && data && data.items.length > 0 && (
        <BookingRecords
          bookings={data.items}
          label={label}
          showTable={scope === 'ALL'}
          onAction={openDialog}
        />
      )}
      {!error && !pageOutOfRange && (pageCount > 1 || page > 1) && (
        <nav
          aria-label={`${label} pagination`}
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
            if (trigger?.isConnected && trigger.getClientRects().length) {
              return trigger;
            }
            return getListFocus();
          }}
          onSaved={(saved) => {
            const leftResults =
              (filters.view === 'UPCOMING' && saved.status === 'CANCELLED') ||
              (filters.roomId && saved.roomId !== filters.roomId);

            if (saved.status === 'CANCELLED' || leftResults || pageCount > 1) {
              actionTrigger.current = null;
            }
            if (leftResults && page > 1 && data?.items.length === 1) {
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
