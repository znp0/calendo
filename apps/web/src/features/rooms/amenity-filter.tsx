'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import type { Ref } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { FormError } from '@/features/account/form-error';
import {
  fetchRooms,
  ROOM_DISCOVERY_QUERY_KEY,
} from '@/features/rooms/rooms-api';
import { fetchAllPages } from '@/lib/api/fetch-all-pages';

export function AmenityFilter({
  id,
  value,
  onChange,
  onBlur,
  inputRef,
  error,
}: {
  id: string;
  value: string[];
  onChange: (value: string[]) => void;
  onBlur: () => void;
  inputRef: Ref<HTMLInputElement>;
  error?: string;
}) {
  const [search, setSearch] = useState('');
  const amenities = useQuery({
    queryKey: [...ROOM_DISCOVERY_QUERY_KEY, 'amenity-options'],
    queryFn: ({ signal }) =>
      fetchAllPages((page, pageSize) => fetchRooms({ page, pageSize }, signal)),
    select: (rooms) =>
      [...new Set(rooms.flatMap((room) => room.amenities))].sort((a, b) =>
        a.localeCompare(b),
      ),
    staleTime: 5 * 60_000,
  });
  const options = [...new Set([...value, ...(amenities.data ?? [])])].sort(
    (a, b) => a.localeCompare(b),
  );
  const visible = options.filter((amenity) =>
    amenity.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );

  return (
    <FieldSet aria-describedby={`${id}-help${error ? ` ${id}-error` : ''}`}>
      <FieldLegend>Amenities</FieldLegend>
      <Input
        id={id}
        ref={inputRef}
        aria-label="Search amenities"
        type="search"
        placeholder="Search amenities"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onBlur={onBlur}
        aria-invalid={Boolean(error)}
      />
      {amenities.isPending && (
        <Skeleton
          role="status"
          aria-label="Loading amenities"
          className="h-20 w-full"
        />
      )}
      {amenities.isError && (
        <div className="grid justify-items-start gap-2">
          <FormError message="Could not load amenities." />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={amenities.isFetching}
            onClick={() => void amenities.refetch()}
          >
            Retry amenities
          </Button>
        </div>
      )}
      {visible.length > 0 && (
        <div className="grid max-h-52 gap-1 overflow-y-auto rounded-sm border border-border bg-card p-2">
          {visible.map((amenity) => (
            <Field
              key={amenity}
              orientation="horizontal"
              className="gap-3 rounded-sm px-2 hover:bg-muted"
            >
              <Checkbox
                id={`${id}-option-${encodeURIComponent(amenity)}`}
                checked={value.includes(amenity)}
                onCheckedChange={(checked) =>
                  onChange(
                    checked
                      ? [...value, amenity]
                      : value.filter((selected) => selected !== amenity),
                  )
                }
                onBlur={onBlur}
              />
              <FieldLabel
                htmlFor={`${id}-option-${encodeURIComponent(amenity)}`}
                className="min-h-11 min-w-0 cursor-pointer py-2 text-sm font-normal wrap-anywhere"
              >
                {amenity}
              </FieldLabel>
            </Field>
          ))}
        </div>
      )}
      {!amenities.isPending && !amenities.isError && visible.length === 0 && (
        <p role="status" className="text-sm text-muted-foreground">
          {options.length
            ? 'No amenities match your search.'
            : 'No amenities listed for active rooms.'}
        </p>
      )}
      <FieldDescription id={`${id}-help`}>
        Show rooms with all selected amenities.
      </FieldDescription>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </FieldSet>
  );
}
