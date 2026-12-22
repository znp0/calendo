import 'server-only';

import { connection } from 'next/server';

import { createApiClient, readApiData } from '@/lib/api/client';
import { apiProxyOrigin } from '@/lib/api/origin';

export async function isSsoEnabled(): Promise<boolean> {
  await connection();
  try {
    return readApiData(
      await createApiClient(apiProxyOrigin).GET('/api/v1/auth/sso'),
    ).enabled;
  } catch {
    return false;
  }
}
