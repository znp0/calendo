import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import type { SubmitEvent } from 'react';

import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  fetchUsers,
  USER_LIST_QUERY_KEY,
} from '@/features/admin-users/admin-users-api';
import type { BookingFilters } from '@/features/bookings/bookings-api';
import { fetchRooms, ROOMS_QUERY_KEY } from '@/features/rooms/rooms-api';
import { fetchAllPages } from '@/lib/api/fetch-all-pages';

const views = [
  { value: 'ALL', label: 'All bookings' },
  { value: 'UPCOMING', label: 'Upcoming' },
  { value: 'PAST', label: 'Past' },
  { value: 'CANCELLED', label: 'Cancelled' },
] as const;

export function BookingFilterForm({
  onApply,
}: {
  onApply: (filters: BookingFilters) => void;
}) {
  const viewId = useId();
  const organizers = useQuery({
    queryKey: [...USER_LIST_QUERY_KEY, 'booking-options'],
    queryFn: ({ signal }) =>
      fetchAllPages((page, pageSize) => fetchUsers({ page, pageSize }, signal)),
    select: (users) =>
      users.map((user) => ({
        id: user.id,
        label:
          user.status === 'INACTIVE'
            ? `${user.name} · ${user.email} (inactive)`
            : `${user.name} · ${user.email}`,
      })),
  });
  const rooms = useQuery({
    queryKey: [...ROOMS_QUERY_KEY, 'booking-filter-options'],
    queryFn: ({ signal }) =>
      fetchAllPages((page, pageSize) =>
        fetchRooms({ status: 'ALL', page, pageSize }, signal),
      ),
    select: (items) =>
      items.map((room) => ({
        id: room.id,
        label:
          room.status === 'INACTIVE'
            ? `${room.name} · ${room.location} (inactive)`
            : `${room.name} · ${room.location}`,
      })),
  });

  function apply(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const view =
      views.find(({ value }) => value === data.get('view'))?.value ?? 'ALL';

    onApply({
      view,
      roomId: String(data.get('roomId') ?? '') || undefined,
      organizerId: String(data.get('organizerId') ?? '') || undefined,
    });
  }

  return (
    <form
      role="search"
      aria-label="Filter bookings"
      onSubmit={apply}
      onReset={() => onApply({ view: 'ALL' })}
    >
      <FieldGroup className="min-[744px]:grid min-[744px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.65fr)] min-[744px]:items-start min-[1128px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.65fr)_auto]">
        <BookingFilterSelect
          label="Organizer"
          name="organizerId"
          allLabel="All organizers"
          resource="organizers"
          query={organizers}
        />
        <BookingFilterSelect
          label="Room"
          name="roomId"
          allLabel="All rooms"
          resource="rooms"
          query={rooms}
        />
        <Field>
          <FieldLabel htmlFor={viewId}>Booking view</FieldLabel>
          <NativeSelect id={viewId} name="view" className="w-full">
            {views.map(({ value, label }) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <div className="flex min-h-14 flex-wrap items-center gap-2 min-[744px]:col-span-full min-[1128px]:col-span-1 min-[1128px]:pt-7">
          <Button type="submit" variant="outline">
            Apply filters
          </Button>
          <Button type="reset" variant="secondary" size="sm">
            Clear filters
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}

function BookingFilterSelect({
  label,
  name,
  allLabel,
  resource,
  query,
}: {
  label: string;
  name: string;
  allLabel: string;
  resource: string;
  query: {
    data?: { id: string; label: string }[];
    isPending: boolean;
    isFetching: boolean;
    isError: boolean;
    refetch: () => Promise<unknown>;
  };
}) {
  const id = useId();
  const descriptionId = `${id}-description`;

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect
        id={id}
        name={name}
        className="w-full"
        disabled={!query.data}
        aria-describedby={
          query.isPending || query.isError ? descriptionId : undefined
        }
      >
        <NativeSelectOption value="">{allLabel}</NativeSelectOption>
        {query.data?.map((option) => (
          <NativeSelectOption key={option.id} value={option.id}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {query.isPending && (
        <FieldDescription id={descriptionId} role="status">
          Loading {resource}…
        </FieldDescription>
      )}
      {query.isError && (
        <div className="flex flex-wrap items-center gap-2">
          <FieldDescription id={descriptionId} role="alert">
            Could not load {resource}.
          </FieldDescription>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Retry {resource}
          </Button>
        </div>
      )}
    </Field>
  );
}
