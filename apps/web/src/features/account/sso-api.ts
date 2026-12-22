import { getCsrfHeaders } from '@/features/account/account-api';
import { createApiClient, readApiData } from '@/lib/api/client';

const api = createApiClient();

export async function startSso(linking: boolean): Promise<void> {
  const headers = await getCsrfHeaders();
  const result = linking
    ? await api.POST('/api/v1/auth/sso/connection', { headers })
    : await api.POST('/api/v1/auth/sso/login', { headers });
  const { authorizationUrl } = readApiData(result);
  window.location.assign(authorizationUrl);
}

export async function fetchSsoSettings(signal: AbortSignal) {
  const { enabled } = readApiData(
    await api.GET('/api/v1/auth/sso', { signal }),
  );
  if (!enabled) {
    return { enabled: false, connected: false };
  }
  const { connected } = readApiData(
    await api.GET('/api/v1/auth/sso/connection', { signal }),
  );
  return { enabled, connected };
}
