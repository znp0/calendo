'use client';

import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import Calendar03Icon from '@hugeicons/core-free-icons/Calendar03Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { FormError } from '@/features/account/form-error';
import { useSession } from '@/features/account/session-provider';
import {
  BOOKINGS_QUERY_KEY,
  fetchBookings,
} from '@/features/bookings/bookings-api';
import { formatScheduleRange } from '@/lib/schedule-time';

const upcomingQuery = {
  scope: 'MINE',
  view: 'UPCOMING',
  page: 1,
  pageSize: 3,
} as const;

export function DashboardOverview() {
  const { user } = useSession();
  const upcoming = useQuery({
    queryKey: [...BOOKINGS_QUERY_KEY, upcomingQuery],
    queryFn: ({ signal }) => fetchBookings(upcomingQuery, signal),
  });

  return (
    <div className="grid gap-8 sm:gap-10">
      <header className="page-intro">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="mt-2 break-words text-muted-foreground">
            Welcome, {user.name}.
          </p>
        </div>
      </header>
      <section aria-labelledby="upcoming-heading" className="grid gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="upcoming-heading"
            className="text-xl font-semibold tracking-tight"
          >
            Your next meetings
          </h2>
          <Link
            href="/bookings"
            className={buttonVariants({ variant: 'ghost', size: 'sm' })}
          >
            View all bookings{' '}
            <HugeiconsIcon
              icon={ArrowRight01Icon}
              aria-hidden="true"
              data-icon="inline-end"
            />
          </Link>
        </div>
        {upcoming.isPending && (
          <Skeleton
            role="status"
            aria-label="Loading upcoming meetings"
            className="h-40 w-full"
          />
        )}
        {upcoming.error && (
          <div className="grid justify-items-start gap-3">
            <FormError message="Could not load your meetings. Try again." />
            <Button
              variant="outline"
              size="sm"
              disabled={upcoming.isFetching}
              onClick={() => void upcoming.refetch()}
            >
              Try again
            </Button>
          </div>
        )}
        {upcoming.data &&
          !upcoming.error &&
          upcoming.data.items.length === 0 && (
            <Empty className="min-h-44 border border-dashed">
              <EmptyHeader>
                <HugeiconsIcon
                  icon={Calendar03Icon}
                  aria-hidden="true"
                  className="mb-2 size-7 text-muted-foreground"
                />
                <EmptyTitle>No upcoming meetings</EmptyTitle>
                <EmptyDescription>
                  When you book a room, your next meetings will appear here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
        {upcoming.data && !upcoming.error && upcoming.data.items.length > 0 && (
          <ul className="grid gap-4 min-[1128px]:grid-cols-3">
            {upcoming.data.items.map((booking) => (
              <li key={booking.id} className="min-w-0">
                <Card className="h-full">
                  <CardHeader>
                    <CardTitle>
                      <h3 className="wrap-anywhere">{booking.title}</h3>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3">
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {formatScheduleRange(booking)} (UTC+7)
                    </p>
                    <Link
                      href={`/rooms/${booking.roomId}`}
                      className="wrap-anywhere font-medium underline decoration-border underline-offset-4 hover:decoration-foreground"
                    >
                      {booking.room.name}
                    </Link>
                    <p className="wrap-anywhere text-sm text-muted-foreground">
                      {booking.room.location}
                    </p>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="grid gap-6 border-t border-border pt-6 sm:grid-cols-2">
        <Link
          href="/calendar"
          className="group flex items-start justify-between gap-4 rounded-sm py-2"
        >
          <div>
            <h2 className="font-semibold">Room calendar</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              View room bookings by day or week.
            </p>
          </div>
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            aria-hidden="true"
            className="mt-1 size-5 shrink-0 text-muted-foreground group-hover:text-primary-active"
          />
        </Link>
        <Link
          href={user.role === 'ADMIN' ? '/admin' : '/account'}
          className="group flex items-start justify-between gap-4 rounded-sm py-2"
        >
          <div>
            <h2 className="font-semibold">
              {user.role === 'ADMIN' ? 'Administration' : 'Account settings'}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {user.role === 'ADMIN'
                ? 'Manage workspace rooms, people, and bookings.'
                : 'View your profile and manage your password.'}
            </p>
          </div>
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            aria-hidden="true"
            className="mt-1 size-5 shrink-0 text-muted-foreground group-hover:text-primary-active"
          />
        </Link>
      </div>
    </div>
  );
}
