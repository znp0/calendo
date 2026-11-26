import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useRef } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { InputField } from '@/components/ui/input-field';
import { FormError, getFormError } from '@/features/account/form-error';
import { createRoom, updateRoom } from '@/features/admin-rooms/admin-rooms-api';
import type {
  CreateRoom,
  Room,
  UpdateRoom,
} from '@/features/admin-rooms/admin-rooms-api';
import type { RoomDialogProps } from '@/features/admin-rooms/room-management';
import { ApiError } from '@/lib/api/client';

const MAX_CAPACITY = 2_147_483_647;
const MAX_AMENITIES = 50;
const ROOM_FIELDS = ['name', 'location', 'capacity'] as const;

type RoomWrite =
  | { kind: 'create'; body: CreateRoom }
  | { kind: 'edit'; id: string; body: UpdateRoom };

function roomLabel(label: string) {
  return z
    .string()
    .trim()
    .min(1, `Enter ${label}.`)
    .refine(
      (value) => Array.from(value).length <= 128 && !value.includes('\0'),
      `Enter ${label} with up to 128 characters.`,
    );
}

const roomSchema = z.object({
  name: roomLabel('a room name'),
  location: roomLabel('a floor'),
  capacity: z
    .string()
    .trim()
    .regex(/^\d+$/u, 'Enter a whole number.')
    .transform(Number)
    .pipe(
      z
        .number()
        .min(1, 'Enter a capacity of at least 1.')
        .max(MAX_CAPACITY, 'Enter a capacity of 2,147,483,647 or less.'),
    ),
  amenities: z
    .array(z.object({ label: roomLabel('an amenity') }))
    .max(MAX_AMENITIES),
});

export function RoomEditor({
  room,
  open,
  onClose,
  onOpenChangeComplete,
  getFinalFocus,
  onSaved,
}: RoomDialogProps & { room?: Room }) {
  const addAmenityButton = useRef<HTMLButtonElement>(null);
  const {
    control,
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof roomSchema>, unknown, z.output<typeof roomSchema>>(
    {
      resolver: zodResolver(roomSchema),
      defaultValues: {
        name: room?.name ?? '',
        location: room?.location ?? '',
        capacity: room ? String(room.capacity) : '',
        amenities: room?.amenities.map((label) => ({ label })) ?? [],
      },
    },
  );
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'amenities',
  });
  const { mutateAsync: save } = useMutation({
    mutationFn: (write: RoomWrite) =>
      write.kind === 'create'
        ? createRoom(write.body)
        : updateRoom(write.id, write.body),
  });

  function removeAmenity(index: number) {
    if (fields.length === 1) {
      addAmenityButton.current?.focus();
    } else {
      const neighbor = index === 0 ? 1 : index - 1;
      setFocus(`amenities.${neighbor}.label`);
    }
    remove(index);
  }

  const submit = handleSubmit(
    async ({ name, location, capacity, amenities }) => {
      const labels = amenities.map(({ label }) => label);

      try {
        if (!room) {
          const created = await save({
            kind: 'create',
            body: { name, location, capacity, amenities: labels },
          });
          onSaved(created, 'Room created.');
          return;
        }

        const changes: UpdateRoom = {};
        if (name !== room.name) {
          changes.name = name;
        }
        if (location !== room.location) {
          changes.location = location;
        }
        if (capacity !== room.capacity) {
          changes.capacity = capacity;
        }
        if (
          labels.length !== room.amenities.length ||
          labels.some((label, index) => label !== room.amenities[index])
        ) {
          changes.amenities = labels;
        }
        if (!Object.keys(changes).length) {
          setError('root', { message: 'Change a room detail before saving.' });
          return;
        }

        const updated = await save({
          kind: 'edit',
          id: room.id,
          body: changes,
        });
        onSaved(updated, 'Room updated.');
      } catch (error) {
        if (error instanceof ApiError) {
          let hasFieldError = false;
          for (const field of ROOM_FIELDS) {
            const message = error.fieldErrors?.[field]?.[0];
            if (message) {
              setError(field, { message }, { shouldFocus: !hasFieldError });
              hasFieldError = true;
            }
          }
          const amenitiesError = error.fieldErrors?.amenities?.[0];
          if (amenitiesError) {
            setError('amenities', { message: amenitiesError });
          }
          if (hasFieldError || amenitiesError) {
            return;
          }
        }

        setError('root', {
          message: getFormError(error, 'Could not save the room. Try again.'),
        });
      }
    },
  );
  const submitLabel = room ? 'Save changes' : 'Create room';

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen, event) => {
        if (!nextOpen) {
          if (isSubmitting) {
            event.cancel();
          } else {
            onClose();
          }
        }
      }}
      onOpenChangeComplete={onOpenChangeComplete}
      disablePointerDismissal
    >
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        finalFocus={getFinalFocus}
      >
        <DialogHeader>
          <DialogTitle>{room ? 'Edit room' : 'Create room'}</DialogTitle>
        </DialogHeader>
        <form
          method="post"
          noValidate
          onSubmit={submit}
          aria-busy={isSubmitting}
          className="flex flex-col gap-6"
        >
          <FieldGroup>
            <InputField
              {...register('name')}
              label="Room name"
              required
              readOnly={isSubmitting}
              error={errors.name?.message}
            />
            <InputField
              {...register('location')}
              label="Floor"
              required
              readOnly={isSubmitting}
              error={errors.location?.message}
            />
            <InputField
              {...register('capacity')}
              label="Capacity"
              inputMode="numeric"
              required
              readOnly={isSubmitting}
              error={errors.capacity?.message}
            />
            <FieldSet className="gap-3">
              <FieldLegend>Amenities</FieldLegend>
              <FieldDescription>
                Add up to 50 amenities, one per field.
              </FieldDescription>
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"
                >
                  <Controller
                    control={control}
                    name={`amenities.${index}.label`}
                    render={({ field: input, fieldState }) => (
                      <InputField
                        {...input}
                        label={`Amenity ${index + 1}`}
                        hideLabel
                        required
                        readOnly={isSubmitting}
                        error={fieldState.error?.message}
                      />
                    )}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mt-1"
                    aria-label={`Remove amenity ${index + 1}`}
                    disabled={isSubmitting}
                    onClick={() => removeAmenity(index)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              <FormError
                message={
                  errors.amenities?.root?.message ?? errors.amenities?.message
                }
              />
              <Button
                ref={addAmenityButton}
                type="button"
                variant="secondary"
                size="sm"
                className="self-start"
                disabled={isSubmitting || fields.length >= MAX_AMENITIES}
                onClick={() => append({ label: '' })}
              >
                Add amenity
              </Button>
            </FieldSet>
          </FieldGroup>
          <FormError message={errors.root?.message} />
          <DialogFooter>
            <DialogClose
              render={
                <Button
                  variant="outline"
                  type="button"
                  disabled={isSubmitting}
                />
              }
            >
              Cancel
            </DialogClose>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
