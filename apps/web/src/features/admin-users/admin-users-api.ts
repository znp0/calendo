import { getCsrfHeaders } from '@/features/account/account-api';
import { createApiClient, readApiData } from '@/lib/api/client';
import type { components, operations } from '@/lib/api/schema';

const api = createApiClient();

export const USER_LIST_QUERY_KEY = ['admin', 'users'] as const;

type UserListQuery = NonNullable<
  operations['UsersController_list']['parameters']['query']
>;
type CreateUser = components['schemas']['CreateUserDto'];
export type UpdateUser = components['schemas']['UpdateUserDto'];
export type UserAccount = components['schemas']['UserDto'];
export type UserFilters = Pick<UserListQuery, 'search' | 'role' | 'status'>;

export async function fetchUsers(query: UserListQuery, signal: AbortSignal) {
  return readApiData(
    await api.GET('/api/v1/users', { params: { query }, signal }),
  );
}

export async function createUser(body: CreateUser) {
  const headers = await getCsrfHeaders();
  return readApiData(await api.POST('/api/v1/users', { headers, body }));
}

export async function updateUser(id: string, body: UpdateUser) {
  const headers = await getCsrfHeaders();
  return readApiData(
    await api.PATCH('/api/v1/users/{id}', {
      params: { path: { id } },
      headers,
      body,
    }),
  );
}
