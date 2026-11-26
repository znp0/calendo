import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { ApiError } from '@/lib/api/client';

export const SESSION_USER_QUERY_KEY = ['session', 'user'] as const;

export type SessionEnd =
  'signed-out' | 'expired' | 'password-changed' | 'account-changed';

export function createSessionClient(onEnd: (reason: SessionEnd) => void) {
  let ended = false;

  function endSession(reason: SessionEnd) {
    if (ended) {
      return;
    }
    ended = true;
    queryClient.clear();
    onEnd(reason);
  }

  function handleApiError(error: Error) {
    if (error instanceof ApiError && error.status === 401) {
      endSession('expired');
    }
  }

  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: handleApiError }),
    mutationCache: new MutationCache({ onError: handleApiError }),
    defaultOptions: { queries: { retry: false, staleTime: 15_000 } },
  });

  return { queryClient, endSession };
}
