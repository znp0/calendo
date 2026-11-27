import Search01Icon from '@hugeicons/core-free-icons/Search01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button, buttonVariants } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { InputField } from '@/components/ui/input-field';
import {
  parseRoomSearch,
  roomSearchHref,
} from '@/features/rooms/room-search-params';
import type { readRoomSearch } from '@/features/rooms/room-search-params';
import { scheduleInputValue } from '@/lib/schedule-time';

type SearchValues = ReturnType<typeof readRoomSearch>;
type FormValues = Omit<SearchValues, 'amenities'> & { amenities: string };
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
  const amenityText = values.amenities.join('\n');
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    values: { ...values, amenities: amenityText },
  });
  const amenitiesError = errors.amenities?.message;

  function search(draft: FormValues) {
    clearErrors();
    const amenities =
      draft.amenities === amenityText
        ? values.amenities
        : draft.amenities.split(/\r?\n/u);
    const result = parseRoomSearch({ ...draft, amenities });

    if (!result.success) {
      const { fieldErrors } = z.flattenError(result.error);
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
      amenities: result.data.amenities.join('\n'),
      startsAt: scheduleInputValue(result.data.startsAt),
      endsAt: scheduleInputValue(result.data.endsAt),
    });
    router.push(roomSearchHref('/rooms', result.data, 1), { scroll: false });
  }

  return (
    <form
      role="search"
      aria-label="Find meeting rooms"
      onSubmit={handleSubmit(search)}
      noValidate
      className="rounded-md border border-border bg-card p-4 min-[744px]:p-6"
    >
      <FieldGroup>
        <FieldGroup className="min-[744px]:grid min-[744px]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <InputField
            {...register('name')}
            label="Room name"
            type="search"
            placeholder="e.g. Nguyễn Huệ"
            error={errors.name?.message}
          />
          <InputField
            {...register('location')}
            label="Floor"
            placeholder="e.g. Tầng 12"
            error={errors.location?.message}
          />
          <InputField
            {...register('minCapacity')}
            label="Minimum capacity"
            inputMode="numeric"
            placeholder="Any size"
            error={errors.minCapacity?.message}
          />
        </FieldGroup>
        <FieldSet>
          <FieldLegend>Requested time (UTC+7)</FieldLegend>
          <FieldGroup className="min-[744px]:grid min-[744px]:grid-cols-2">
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
          </FieldGroup>
        </FieldSet>
        <div className="grid gap-4 min-[744px]:grid-cols-[minmax(0,1fr)_auto] min-[744px]:items-end">
          <Field data-invalid={Boolean(amenitiesError)}>
            <FieldLabel htmlFor={id}>Amenities</FieldLabel>
            <textarea
              {...register('amenities')}
              id={id}
              rows={2}
              placeholder="e.g. Whiteboard"
              aria-invalid={Boolean(amenitiesError)}
              aria-describedby={
                amenitiesError ? `${id}-help ${id}-error` : `${id}-help`
              }
              className="form-control min-h-14 w-full resize-y rounded-sm px-3 py-3 placeholder:text-muted-foreground"
            />
            <FieldDescription id={`${id}-help`}>
              Use the exact amenity labels, one per line.
            </FieldDescription>
            {amenitiesError && (
              <FieldError id={`${id}-error`}>{amenitiesError}</FieldError>
            )}
          </Field>
          <div className="flex flex-wrap items-center gap-2 min-[744px]:pb-6">
            <Button type="submit">
              <HugeiconsIcon
                icon={Search01Icon}
                aria-hidden="true"
                data-icon="inline-start"
              />
              Search rooms
            </Button>
            {hasFilters && (
              <Link
                href="/rooms"
                scroll={false}
                className={buttonVariants({ variant: 'secondary', size: 'sm' })}
              >
                Clear filters
              </Link>
            )}
          </div>
        </div>
      </FieldGroup>
    </form>
  );
}
