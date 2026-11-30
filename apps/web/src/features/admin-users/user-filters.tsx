import type { SubmitEvent } from 'react';
import { useId } from 'react';

import { FilterActions } from '@/components/forms/filter-actions';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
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
      <FieldGroup className="min-[744px]:grid min-[744px]:grid-cols-3 min-[744px]:items-start">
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
          <SelectField
            id={`${id}-role`}
            name="role"
            options={[
              { value: '', label: 'All roles' },
              ...Object.entries(USER_ROLE_LABELS).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-status`}>Status</FieldLabel>
          <SelectField
            id={`${id}-status`}
            name="status"
            options={[
              { value: '', label: 'All statuses' },
              ...Object.entries(USER_STATUS_LABELS).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
        </Field>
        <FilterActions hasFilters={isFiltered} />
      </FieldGroup>
    </form>
  );
}
