import type { UserAccount } from '@/features/admin-users/admin-users-api';

export const USER_ROLE_LABELS = {
  MEMBER: 'Member',
  ADMIN: 'Administrator',
} satisfies Record<UserAccount['role'], string>;

export const USER_STATUS_LABELS = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
} satisfies Record<UserAccount['status'], string>;

export const LAST_ADMIN_MESSAGE =
  'Assign the administrator role to another active account first.';
