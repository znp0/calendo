import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import { Button } from '@/components/ui/button';
import { FieldGroup } from '@/components/ui/field';
import { InputField } from '@/components/ui/input-field';
import { roomSlotTimeError } from '@/features/rooms/room-calendar-range';
import { optionalScheduleRange, scheduleInputValue } from '@/lib/schedule-time';
import type { ScheduleRange } from '@/lib/schedule-time';

export function RoomTimeSelection({
  suggested,
  onSelect,
}: {
  suggested: ScheduleRange | null;
  onSelect: (range: ScheduleRange) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ScheduleRange>();

  useEffect(() => {
    reset({
      startsAt: scheduleInputValue(suggested?.startsAt),
      endsAt: scheduleInputValue(suggested?.endsAt),
    });
  }, [reset, suggested]);

  function checkTime(values: ScheduleRange) {
    const result = optionalScheduleRange.safeParse(values);
    if (!result.success) {
      const { fieldErrors } = result.error.flatten();
      const field = fieldErrors.startsAt ? 'startsAt' : 'endsAt';
      setError(
        field,
        { message: fieldErrors[field]?.[0] },
        { shouldFocus: true },
      );
      return;
    }

    const { startsAt, endsAt } = result.data;
    if (!startsAt) {
      setError(
        'startsAt',
        { message: 'Enter a start date and time.' },
        { shouldFocus: true },
      );
      return;
    }
    if (!endsAt) {
      setError(
        'endsAt',
        { message: 'Enter an end date and time.' },
        { shouldFocus: true },
      );
      return;
    }
    const range = { startsAt, endsAt };
    const error = roomSlotTimeError(range);
    if (error) {
      setError(error.field, { message: error.message }, { shouldFocus: true });
      return;
    }

    onSelect(range);
  }

  return (
    <form onSubmit={handleSubmit(checkTime)} noValidate>
      <FieldGroup>
        <InputField
          {...register('startsAt')}
          label="Start date and time"
          type="datetime-local"
          error={errors.startsAt?.message}
          required
        />
        <InputField
          {...register('endsAt')}
          label="End date and time"
          type="datetime-local"
          error={errors.endsAt?.message}
          required
        />
        <Button type="submit" className="self-start">
          Check availability
        </Button>
      </FieldGroup>
    </form>
  );
}
