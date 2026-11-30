import Link from 'next/link';
import { useId } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { BookingListItem } from '@/features/bookings/bookings-api';
import {
  formatScheduleRange,
  scheduleStartsInFuture,
} from '@/lib/schedule-time';
import { cn } from '@/lib/utils';

export type BookingAction = 'edit' | 'cancel';

type RecordAction = (
  action: BookingAction,
  booking: BookingListItem,
  trigger: HTMLButtonElement,
) => void;

export function BookingRecords({
  bookings,
  label,
  showTable,
  onAction,
}: {
  bookings: BookingListItem[];
  label: string;
  showTable: boolean;
  onAction: RecordAction;
}) {
  return (
    <>
      {showTable && (
        <div className="hidden overflow-hidden rounded-md border min-[960px]:block">
          <Table aria-label={label} className="table-fixed">
            <TableHeader className="bg-secondary">
              <TableRow>
                <TableHead scope="col" className="w-1/5 ps-4">
                  Booking
                </TableHead>
                <TableHead scope="col" className="w-1/5">
                  When
                </TableHead>
                <TableHead scope="col">Room</TableHead>
                <TableHead scope="col" className="w-[16%]">
                  Organizer
                </TableHead>
                <TableHead scope="col" className="w-24">
                  Status
                </TableHead>
                <TableHead scope="col" className="w-36 pe-4">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookings.map((booking) => (
                <TableRow key={booking.id} aria-label={booking.title}>
                  <TableCell className="ps-4 wrap-anywhere whitespace-normal font-semibold">
                    {booking.title}
                  </TableCell>
                  <TableCell className="whitespace-normal tabular-nums">
                    {formatScheduleRange(booking)}
                  </TableCell>
                  <TableCell className="wrap-anywhere whitespace-normal">
                    <BookingRoom booking={booking} />
                  </TableCell>
                  <TableCell className="wrap-anywhere whitespace-normal">
                    {booking.organizer.name}
                  </TableCell>
                  <TableCell>
                    <BookingStatus booking={booking} />
                  </TableCell>
                  <TableCell className="pe-4">
                    <BookingActions booking={booking} onAction={onAction} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <ul
        role="list"
        aria-label={label}
        className={cn('grid gap-3', showTable && 'min-[960px]:hidden')}
      >
        {bookings.map((booking) => (
          <li key={booking.id} className="min-w-0">
            <BookingSummary booking={booking} onAction={onAction} />
          </li>
        ))}
      </ul>
    </>
  );
}

function BookingStatus({ booking }: { booking: BookingListItem }) {
  const cancelled = booking.status === 'CANCELLED';

  return (
    <Badge variant={cancelled ? 'outline' : 'active'}>
      {cancelled ? 'Cancelled' : 'Confirmed'}
    </Badge>
  );
}

function BookingRoom({ booking }: { booking: BookingListItem }) {
  return (
    <>
      <Link
        href={`/rooms/${booking.roomId}`}
        className="underline underline-offset-4"
      >
        {booking.room.name}
      </Link>
      {' · '}
      {booking.room.location}
    </>
  );
}

function BookingActions({
  booking,
  onAction,
}: {
  booking: BookingListItem;
  onAction: RecordAction;
}) {
  if (
    booking.status !== 'CONFIRMED' ||
    !scheduleStartsInFuture(booking.startsAt)
  ) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={(event) => onAction('edit', booking, event.currentTarget)}
      >
        Edit booking
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={(event) => onAction('cancel', booking, event.currentTarget)}
      >
        Cancel booking
      </Button>
    </div>
  );
}

function BookingSummary({
  booking,
  onAction,
}: {
  booking: BookingListItem;
  onAction: RecordAction;
}) {
  const titleId = useId();
  return (
    <Card
      role="article"
      aria-labelledby={titleId}
      className="gap-4 border-l-[3px] border-l-primary-disabled"
    >
      <CardHeader>
        <CardTitle>
          <h2 id={titleId} className="wrap-anywhere font-semibold">
            {booking.title}
          </h2>
        </CardTitle>
        <CardAction>
          <BookingStatus booking={booking} />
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
              <BookingRoom booking={booking} />
            </dd>
          </div>
          <div className="min-w-0 wrap-anywhere">
            <dt className="text-muted-foreground">Organizer</dt>
            <dd>{booking.organizer.name}</dd>
          </div>
        </dl>
        <BookingActions booking={booking} onAction={onAction} />
      </CardContent>
    </Card>
  );
}
