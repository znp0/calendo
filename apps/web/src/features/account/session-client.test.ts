import { describe, expect, it, vi } from 'vitest';

import { createSessionClient } from '@/features/account/session-client';
import { ApiError } from '@/lib/api/client';

describe('private query data', () => {
  it.each(['signed-out', 'password-changed', 'account-changed'] as const)(
    'clears queries and mutations on %s',
    (reason) => {
      const onEnd = vi.fn();
      const { queryClient, endSession } = createSessionClient(onEnd);
      queryClient.setQueryData(['users', 'total'], 7);
      queryClient.getMutationCache().build(queryClient, {});

      endSession(reason);

      expect(queryClient.getQueryCache().getAll()).toEqual([]);
      expect(queryClient.getMutationCache().getAll()).toEqual([]);
      expect(onEnd).toHaveBeenCalledExactlyOnceWith(reason);
    },
  );

  it('clears other query data when a protected request returns 401', async () => {
    const onEnd = vi.fn();
    const { queryClient } = createSessionClient(onEnd);
    queryClient.setQueryData(['users', 'total'], 7);

    const unauthorized = new ApiError(401);
    await expect(
      queryClient.fetchQuery({
        queryKey: ['session', 'user'],
        queryFn: () => Promise.reject(unauthorized),
      }),
    ).rejects.toBe(unauthorized);

    expect(queryClient.getQueryCache().getAll()).toEqual([]);
    expect(onEnd).toHaveBeenCalledExactlyOnceWith('expired');
  });
});
