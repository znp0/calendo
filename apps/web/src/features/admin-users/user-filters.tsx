import type { SubmitEvent } from 'react';
import { useId } from 'react';

import { Button } from '@/components/ui/button';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import type { UserFilters } from '@/features/admin-users/admin-users-api';
import {
  USER_ROLE_LABELS,
  USER_STATUS_LABELS,
} from '@/features/admin-users/user-options';

export function UserFilterForm({
  filters,
  onApply,
}: {
  filters: UserFilters;
  onApply: (filters: UserFilters) => void;
}) {
  const id = useId();
  const isFiltered = Boolean(filters.search || filters.role || filters.status);

  function apply(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const search = String(data.get('search') ?? '').trim();
    const role = data.get('role');
    const status = data.get('status');

    onApply({
      search: search || undefined,
      role: role === 'MEMBER' || role === 'ADMIN' ? role : undefined,
      status: status === 'ACTIVE' || status === 'INACTIVE' ? status : undefined,
    });
  }

  return (
    <form
      role="search"
      aria-label="Filter user accounts"
      onSubmit={apply}
      onReset={() => onApply({})}
    >
      <FieldGroup className="min-[744px]:grid min-[744px]:grid-cols-[minmax(12rem,2fr)_minmax(11rem,1fr)_minmax(8rem,1fr)] min-[744px]:items-end min-[1128px]:grid-cols-[minmax(15rem,2fr)_minmax(11rem,1fr)_minmax(8rem,1fr)_auto]">
        <Field>
          <FieldLabel htmlFor={`${id}-search`}>
            Search by name or email
          </FieldLabel>
          <Input
            id={`${id}-search`}
            type="search"
            name="search"
            placeholder="e.g. Nguyễn An"
            maxLength={254}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-role`}>Role</FieldLabel>
          <NativeSelect className="w-full" id={`${id}-role`} name="role">
            <NativeSelectOption value="">All roles</NativeSelectOption>
            {Object.entries(USER_ROLE_LABELS).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-status`}>Status</FieldLabel>
          <NativeSelect className="w-full" id={`${id}-status`} name="status">
            <NativeSelectOption value="">All statuses</NativeSelectOption>
            {Object.entries(USER_STATUS_LABELS).map(([value, label]) => (
              <NativeSelectOption key={value} value={value}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <div className="flex flex-wrap items-center gap-2 min-[744px]:col-span-full min-[1128px]:col-span-1">
          <Button type="submit" variant="outline">
            Apply filters
          </Button>
          <Button
            type="reset"
            variant="secondary"
            size="sm"
            disabled={!isFiltered}
          >
            Clear filters
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
