'use client';

import Search01Icon from '@hugeicons/core-free-icons/Search01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button, buttonVariants } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { InputField } from '@/components/ui/input-field';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { AmenityFilter } from '@/features/rooms/amenity-filter';
import {
  parseRoomSearch,
  roomSearchHref,
} from '@/features/rooms/room-search-params';
import type { readRoomSearch } from '@/features/rooms/room-search-params';
import { scheduleInputValue } from '@/lib/schedule-time';

const desktopQuery = '(min-width: 744px)';
function subscribeLayout(onChange: () => void) {
  const query = window.matchMedia(desktopQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
function desktopSnapshot() {
  return window.matchMedia(desktopQuery).matches;
}
function serverSnapshot() {
  return true;
}

type SearchValues = ReturnType<typeof readRoomSearch>;
const fields = [
  'name',
  'location',
  'minCapacity',
  'startsAt',
  'endsAt',
  'amenities',
] as const;

export function RoomSearchForm({
  values,
  hasFilters,
}: {
  values: SearchValues;
  hasFilters: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const formId = `${id}-search`;
  const desktop = useSyncExternalStore(
    subscribeLayout,
    desktopSnapshot,
    serverSnapshot,
  );
  const [filtersOpen, setFiltersOpen] = useState(false);
  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    reset,
    formState: { errors },
  } = useForm<SearchValues>({ values });
  const moreCount = Number(Boolean(values.location)) + values.amenities.length;
  const totalCount =
    moreCount +
    Number(Boolean(values.name)) +
    Number(Boolean(values.minCapacity)) +
    Number(Boolean(values.startsAt || values.endsAt));

  function search(draft: SearchValues) {
    clearErrors();
    const result = parseRoomSearch(draft);
    if (!result.success) {
      const { fieldErrors } = z.flattenError(result.error);
      const first = fields.find((field) => fieldErrors[field]?.length);
      if (first) {
        if (!desktop) {
          flushSync(() => setFiltersOpen(first !== 'name'));
        } else if (first === 'location' || first === 'amenities') {
          flushSync(() => setFiltersOpen(true));
        }
      }
      let shouldFocus = true;
      for (const field of fields) {
        const message = fieldErrors[field]?.[0];
        if (message) {
          setError(field, { message }, { shouldFocus });
          shouldFocus = false;
        }
      }
      return;
    }
    reset({
      name: result.data.name,
      location: result.data.location,
      minCapacity: result.data.minCapacity?.toString() ?? '',
      amenities: result.data.amenities,
      startsAt: scheduleInputValue(result.data.startsAt),
      endsAt: scheduleInputValue(result.data.endsAt),
    });
    setFiltersOpen(false);
    router.push(roomSearchHref('/rooms', result.data, 1), { scroll: false });
  }

  const timeAndCapacity = (
    <>
      <InputField
        {...register('startsAt')}
        label="Start date and time"
        type="datetime-local"
        error={errors.startsAt?.message}
      />
      <InputField
        {...register('endsAt')}
        label="End date and time"
        type="datetime-local"
        error={errors.endsAt?.message}
      />
      <InputField
        {...register('minCapacity')}
        label="Minimum capacity"
        inputMode="numeric"
        placeholder="Any size"
        error={errors.minCapacity?.message}
      />
    </>
  );
  const additionalFields = (
    <FieldGroup
      className={
        desktop
          ? 'grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-start'
          : undefined
      }
    >
      <InputField
        {...register('location')}
        label="Floor"
        placeholder="e.g. Tầng 12"
        error={errors.location?.message}
      />
      <Controller
        control={control}
        name="amenities"
        render={({ field }) => (
          <AmenityFilter
            id={`${id}-amenities`}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            inputRef={field.ref}
            error={errors.amenities?.message}
          />
        )}
      />
    </FieldGroup>
  );
  const clearFilters = hasFilters && (
    <Link
      href="/rooms"
      scroll={false}
      onNavigate={() => setFiltersOpen(false)}
      className={buttonVariants({ variant: 'secondary' })}
    >
      Clear filters
    </Link>
  );
  const submit = (
    <Button type="submit" form={formId}>
      <HugeiconsIcon
        icon={Search01Icon}
        aria-hidden="true"
        data-icon="inline-start"
      />
      Search rooms
    </Button>
  );

  return (
    <form
      id={formId}
      role="search"
      aria-label="Find meeting rooms"
      onSubmit={handleSubmit(search)}
      noValidate
      className="grid gap-5 rounded-md border border-border bg-card p-4 sm:p-5"
    >
      <FieldGroup
        className={
          desktop
            ? 'grid grid-cols-2 items-start min-[1280px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,0.8fr)]'
            : undefined
        }
      >
        <InputField
          {...register('name')}
          label="Room name"
          type="search"
          placeholder="Search meeting rooms"
          error={errors.name?.message}
        />
        {desktop && timeAndCapacity}
      </FieldGroup>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {desktop ? (
          <Button
            type="button"
            variant="outline"
            aria-expanded={filtersOpen}
            aria-controls={`${id}-more`}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            More filters{moreCount > 0 ? ` (${moreCount})` : ''}
          </Button>
        ) : (
          <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
            <SheetTrigger render={<Button type="button" variant="outline" />}>
              Filters{totalCount > 0 ? ` (${totalCount})` : ''}
            </SheetTrigger>
            <SheetContent
              className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md"
              aria-describedby={`${id}-description`}
            >
              <SheetHeader>
                <SheetTitle>Room filters</SheetTitle>
                <SheetDescription id={`${id}-description`}>
                  Choose capacity, time, floor, and amenities. Times use UTC+7.
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-5 px-4 pb-6">
                <FieldGroup>{timeAndCapacity}</FieldGroup>
                {additionalFields}
                <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                  {submit}
                  {clearFilters}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        )}
        <div className="flex flex-wrap gap-2">
          {clearFilters}
          {submit}
        </div>
      </div>
      {desktop && filtersOpen && (
        <div id={`${id}-more`} className="border-t border-border pt-5">
          {additionalFields}
        </div>
      )}
    </form>
  );
}
