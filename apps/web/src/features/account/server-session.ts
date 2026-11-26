import 'server-only';

import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { cache } from 'react';

import type { SessionUser } from '@/features/account/account-api';
import { ApiError, createApiClient, readApiData } from '@/lib/api/client';
import { apiProxyOrigin } from '@/lib/api/origin';

type ServerSession =
  | { status: 'authenticated'; user: SessionUser }
  | { status: 'anonymous' | 'expired' | 'unavailable' };

export const getServerSession = cache(async (): Promise<ServerSession> => {
  // Resolve the session only when a navigation request arrives.
  await connection();

  const sessionCookie = (await cookies()).get('calendo.sid')?.value;
  if (!sessionCookie) {
    return { status: 'anonymous' };
  }

  try {
    const api = createApiClient(apiProxyOrigin);
    const user = readApiData(
      await api.GET('/api/v1/auth/me', {
        headers: { Cookie: `calendo.sid=${encodeURIComponent(sessionCookie)}` },
      }),
    );
    return { status: 'authenticated', user };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return { status: 'expired' };
    }
    return { status: 'unavailable' };
  }
});
