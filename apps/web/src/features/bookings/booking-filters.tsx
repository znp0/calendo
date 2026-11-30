import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';
import type { SubmitEvent } from 'react';

import { FilterActions } from '@/components/forms/filter-actions';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { SelectField } from '@/components/ui/select-field';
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
  filters,
  onApply,
}: {
  filters: BookingFilters;
  onApply: (filters: BookingFilters) => void;
}) {
  const viewId = useId();
  const hasFilters =
    filters.view !== 'ALL' || Boolean(filters.roomId || filters.organizerId);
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
      <FieldGroup className="min-[744px]:grid min-[744px]:grid-cols-3 min-[744px]:items-start">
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
          <SelectField id={viewId} name="view" options={[...views]} />
        </Field>
        <FilterActions hasFilters={hasFilters} />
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
      <SelectField
        id={id}
        name={name}
        disabled={!query.data}
        aria-describedby={
          query.isPending || query.isError ? descriptionId : undefined
        }
        options={[
          { value: '', label: allLabel },
          ...(query.data ?? []).map((option) => ({
            value: option.id,
            label: option.label,
          })),
        ]}
      />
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
