'use client';

import ArrowLeft01Icon from '@hugeicons/core-free-icons/ArrowLeft01Icon';
import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { Temporal } from 'temporal-polyfill';

import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { InputField } from '@/components/ui/input-field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { FormError, getFormError } from '@/features/account/form-error';
import { RoomBookingForm } from '@/features/bookings/room-booking-form';
import {
  roomCalendarLabel,
  roomCalendarRange,
  roomSlotTimeError,
  scheduleRangesOverlap,
} from '@/features/rooms/room-calendar-range';
import type { CalendarView } from '@/features/rooms/room-calendar-range';
import { roomSearchHref } from '@/features/rooms/room-search-params';
import {
  fetchCalendar,
  ROOM_CALENDARS_QUERY_KEY,
} from '@/features/rooms/rooms-api';
import type { CalendarBooking, Room } from '@/features/rooms/rooms-api';
import {
  formatScheduleRange,
  SCHEDULE_TIME_ZONE,
  scheduleDate,
  scheduleInputValue,
} from '@/lib/schedule-time';
import type { ScheduleRange } from '@/lib/schedule-time';
import { cn } from '@/lib/utils';

import '@/features/rooms/room-calendar-theme';

const RoomCalendarGrid = dynamic(
  () =>
    import('./room-calendar-grid').then((module) => module.RoomCalendarGrid),
  { ssr: false, loading: CalendarLoading },
);

function CalendarLoading() {
  return (
    <Skeleton
      role="status"
      aria-label="Loading calendar"
      className="h-48 w-full"
    />
  );
}

function calendarQuery(
  roomId: string | undefined,
  range: ScheduleRange | null,
) {
  return queryOptions({
    queryKey: [...ROOM_CALENDARS_QUERY_KEY, roomId, range],
    queryFn: range
      ? ({ signal }) => fetchCalendar(range, signal, roomId)
      : skipToken,
  });
}

export function BookingCalendar({
  room,
  requested = null,
}:
  | { room: Room; requested?: ScheduleRange | null }
  | { room?: never; requested?: never }) {
  const headingId = useId();
  const gridId = useId();
  const canSelect = room?.status === 'ACTIVE';
  const [date, setDate] = useState(() =>
    requested
      ? scheduleDate(requested.startsAt)
      : Temporal.Now.plainDateISO(SCHEDULE_TIME_ZONE),
  );
  const [view, setView] = useState<CalendarView>(requested ? 'day' : 'week');
  const [showGrid, setShowGrid] = useState(false);
  const [suggested, setSuggested] = useState(requested);
  const [selection, setSelection] = useState(() => {
    if (requested && canSelect && !roomSlotTimeError(requested)) {
      return requested;
    }
    return null;
  });
  const [openBooking, setOpenBooking] = useState<CalendarBooking | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);
  const bookingTrigger = useRef<HTMLElement>(null);

  const visibleRange = roomCalendarRange(date, view);
  const calendar = useQuery(calendarQuery(room?.id, visibleRange));
  const bookings = calendar.data?.items;
  const slot = useQuery(calendarQuery(room?.id, canSelect ? selection : null));
  const selected =
    selection &&
    slot.data?.items.length === 0 &&
    !slot.isFetching &&
    !slot.error
      ? selection
      : null;
  const scrollTo = selection ?? suggested;
  const scrollTime =
    scrollTo && scheduleRangesOverlap(visibleRange, scrollTo)
      ? scheduleInputValue(
          Date.parse(scrollTo.startsAt) < Date.parse(visibleRange.startsAt)
            ? visibleRange.startsAt
            : scrollTo.startsAt,
        ).slice(11)
      : undefined;
  const roomsHref =
    !room && suggested
      ? roomSearchHref(
          '/rooms',
          { name: '', location: '', amenities: [], ...suggested },
          1,
        )
      : '/rooms';

  function showDate(timestamp: string) {
    const startsAt = Date.parse(timestamp);
    if (
      startsAt < Date.parse(visibleRange.startsAt) ||
      startsAt >= Date.parse(visibleRange.endsAt)
    ) {
      setDate(scheduleDate(timestamp));
    }
  }

  function checkTime(range: ScheduleRange) {
    if (
      selection?.startsAt === range.startsAt &&
      selection.endsAt === range.endsAt
    ) {
      void slot.refetch();
      return;
    }
    setSelection(range);
    showDate(range.startsAt);
  }

  function showBooking(booking: CalendarBooking, trigger: HTMLElement) {
    bookingTrigger.current = trigger;
    setOpenBooking(booking);
    setBookingOpen(true);
  }

  return (
    <section
      id={room ? 'availability' : undefined}
      aria-labelledby={headingId}
      className={cn(
        'grid min-w-0 items-start gap-4',
        canSelect && 'min-[1128px]:grid-cols-[minmax(0,1fr)_18rem]',
      )}
    >
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>
            <h2 id={headingId}>
              {room ? 'Room availability' : 'All room bookings'}
            </h2>
          </CardTitle>
          <CardDescription>Vietnam time (UTC+7)</CardDescription>
        </CardHeader>
        <CardContent className="grid min-w-0 gap-4">
          {!room && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Link href={roomsHref} className={buttonVariants({ size: 'sm' })}>
                {suggested ? 'Find rooms for this time' : 'Find a room to book'}
              </Link>
              {suggested && (
                <p role="status" className="text-sm tabular-nums">
                  {formatScheduleRange(suggested)} (UTC+7)
                </p>
              )}
            </div>
          )}
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Calendar controls"
          >
            <Button
              variant="outline"
              size="icon"
              aria-label={`Previous ${view}`}
              onClick={() =>
                setDate((current) =>
                  current.subtract({ days: view === 'week' ? 7 : 1 }),
                )
              }
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label={`Next ${view}`}
              onClick={() =>
                setDate((current) =>
                  current.add({ days: view === 'week' ? 7 : 1 }),
                )
              }
            >
              <HugeiconsIcon icon={ArrowRight01Icon} aria-hidden="true" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setDate(Temporal.Now.plainDateISO(SCHEDULE_TIME_ZONE))
              }
            >
              Today
            </Button>
            <NativeSelect
              aria-label="Calendar view"
              size="sm"
              value={view}
              onChange={(event) =>
                setView(event.target.value === 'week' ? 'week' : 'day')
              }
            >
              <NativeSelectOption value="day">Day</NativeSelectOption>
              <NativeSelectOption value="week">Week</NativeSelectOption>
            </NativeSelect>
            <div className="w-full min-[560px]:w-auto">
              <InputField
                type="date"
                label="Go to date"
                hideLabel
                value={date.toString()}
                className="min-h-11 py-2"
                onChange={(event) => {
                  if (/^(?!0000)\d{4}-\d{2}-\d{2}$/u.test(event.target.value)) {
                    setDate(Temporal.PlainDate.from(event.target.value));
                  }
                }}
              />
            </div>
          </div>
          <h3 aria-live="polite" className="font-semibold tabular-nums">
            {roomCalendarLabel(date, view)}
          </h3>
          {calendar.isPending && <CalendarLoading />}
          {calendar.error && (
            <div className="grid justify-items-start gap-3">
              <FormError
                message={getFormError(
                  calendar.error,
                  'Could not load the calendar. Try again.',
                )}
              />
              <Button
                variant="outline"
                size="sm"
                disabled={calendar.isFetching}
                onClick={() => void calendar.refetch()}
              >
                Try again
              </Button>
            </div>
          )}
          {bookings && !calendar.error && (
            <>
              {bookings.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No bookings in this {view}.
                </p>
              )}
              {bookings.length > 0 && (
                <ul
                  aria-label="Bookings"
                  className="divide-y divide-border rounded-md border min-[744px]:hidden"
                >
                  {bookings.map((booking) => (
                    <li key={booking.id}>
                      <button
                        type="button"
                        className="grid min-h-11 w-full cursor-pointer gap-1 rounded-sm p-3 text-left text-sm hover:bg-muted focus-visible:outline-offset-[-3px]"
                        aria-haspopup="dialog"
                        onClick={(event) =>
                          showBooking(booking, event.currentTarget)
                        }
                      >
                        <span className="wrap-anywhere font-semibold">
                          {booking.title}
                        </span>
                        <span className="tabular-nums">
                          {formatScheduleRange(booking)}
                        </span>
                        <span className="wrap-anywhere text-muted-foreground">
                          {!room && `${booking.room.name} · `}
                          {booking.organizer.name}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <Button
                variant="outline"
                size="sm"
                className="justify-self-start min-[744px]:hidden"
                aria-controls={gridId}
                aria-expanded={showGrid}
                onClick={() => setShowGrid(!showGrid)}
              >
                {showGrid ? 'Hide time grid' : 'Show time grid'}
              </Button>
              <div
                id={gridId}
                className={cn('min-[744px]:block', !showGrid && 'hidden')}
              >
                <RoomCalendarGrid
                  bookings={bookings}
                  date={date.toString()}
                  view={view}
                  canSelect={!room || canSelect}
                  showRoom={!room}
                  selected={room ? selected : suggested}
                  scrollTime={scrollTime}
                  onSelect={(range) => {
                    setSuggested(range);
                    if (room) {
                      checkTime(range);
                    }
                  }}
                  onBooking={(id, trigger) => {
                    const booking = bookings.find((item) => item.id === id);
                    if (booking) {
                      showBooking(booking, trigger);
                    }
                  }}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>
      {canSelect && (
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>
              <h3>Book room</h3>
            </CardTitle>
            <CardDescription className="wrap-anywhere">
              {room.name} · {room.location}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <RoomBookingForm
              room={room}
              suggested={suggested}
              onCheckTime={checkTime}
              onBooked={(booking) => {
                setSelection(null);
                setSuggested({
                  startsAt: booking.startsAt,
                  endsAt: booking.endsAt,
                });
                setDate(scheduleDate(booking.startsAt));
              }}
            />
            {selection && (
              <div
                role="status"
                className="grid justify-items-start gap-2 text-sm tabular-nums"
              >
                <p>{formatScheduleRange(selection)} (UTC+7)</p>
                {slot.isFetching && <p>Checking availability…</p>}
                {!slot.isFetching && !slot.error && slot.data && (
                  <Badge variant="outline">
                    {selected
                      ? 'Available for selected time'
                      : 'Unavailable for selected time'}
                  </Badge>
                )}
              </div>
            )}
            {slot.error && (
              <div className="grid justify-items-start gap-3">
                <FormError
                  message={getFormError(
                    slot.error,
                    'Could not check availability. Try again.',
                  )}
                />
                <Button
                  variant="outline"
                  size="sm"
                  disabled={slot.isFetching}
                  onClick={() => void slot.refetch()}
                >
                  Try again
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      <Dialog open={bookingOpen} onOpenChange={setBookingOpen}>
        {openBooking && (
          <DialogContent finalFocus={bookingTrigger}>
            <DialogHeader className="pr-10">
              <DialogTitle className="wrap-anywhere">
                {openBooking.title}
              </DialogTitle>
              <DialogDescription>Confirmed booking</DialogDescription>
            </DialogHeader>
            <dl className="grid gap-3">
              <div>
                <dt className="font-semibold">Room</dt>
                <dd className="wrap-anywhere">
                  {openBooking.room.name} · {openBooking.room.location}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Organizer</dt>
                <dd className="wrap-anywhere">{openBooking.organizer.name}</dd>
              </div>
              <div>
                <dt className="font-semibold">Time (UTC+7)</dt>
                <dd className="tabular-nums">
                  {formatScheduleRange(openBooking)}
                </dd>
              </div>
            </dl>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
