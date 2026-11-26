import {
  assertApiSuccess,
  createApiClient,
  readApiData,
} from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

const api = createApiClient();

export type SessionUser = components['schemas']['AuthenticatedUserDto'];
type Login = components['schemas']['LoginDto'];
type PasswordChange = components['schemas']['ChangePasswordDto'];

async function csrfHeaders() {
  const { csrfToken } = readApiData(await api.GET('/api/v1/auth/csrf'));
  return { 'X-CSRF-Token': csrfToken };
}

export async function signIn(body: Login): Promise<void> {
  const headers = await csrfHeaders();
  assertApiSuccess(await api.POST('/api/v1/auth/login', { headers, body }));
}

export async function signOut(): Promise<void> {
  const headers = await csrfHeaders();
  assertApiSuccess(await api.POST('/api/v1/auth/logout', { headers }));
}

export async function updatePassword(body: PasswordChange): Promise<void> {
  const headers = await csrfHeaders();
  assertApiSuccess(await api.PATCH('/api/v1/auth/password', { headers, body }));
}

export async function fetchSessionUser(
  signal: AbortSignal,
): Promise<SessionUser> {
  return readApiData(await api.GET('/api/v1/auth/me', { signal }));
}

export async function fetchUserCount(signal: AbortSignal): Promise<number> {
  const result = await api.GET('/api/v1/users', {
    params: { query: { pageSize: 1 } },
    signal,
  });
  return readApiData(result).total;
}
