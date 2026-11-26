'use client';

import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

import { SessionLoading } from '@/components/shell/session-loading';
import { fetchSessionUser } from '@/features/account/account-api';
import type { SessionUser } from '@/features/account/account-api';
import {
  createSessionClient,
  SESSION_USER_QUERY_KEY,
} from '@/features/account/session-client';
import type { SessionEnd } from '@/features/account/session-client';

interface SessionContextValue {
  user: SessionUser;
  endSession: (reason: SessionEnd) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({
  user,
  children,
}: {
  user: SessionUser;
  children: ReactNode;
}) {
  const [ending, setEnding] = useState(false);
  const [{ queryClient, endSession }] = useState(() =>
    createSessionClient((reason) => {
      setEnding(true);
      let destination = '/login';
      if (reason === 'account-changed') {
        destination = '/';
      } else if (reason !== 'signed-out') {
        destination = `/login?notice=${reason}`;
      }
      // Reload the app so the Next.js router discards pages from the previous session.
      window.location.replace(destination);
    }),
  );

  if (ending) {
    return <SessionLoading message="Ending your session…" />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ActiveSession initialUser={user} endSession={endSession}>
        {children}
      </ActiveSession>
    </QueryClientProvider>
  );
}

function ActiveSession({
  initialUser,
  endSession,
  children,
}: {
  initialUser: SessionUser;
  endSession: SessionContextValue['endSession'];
  children: ReactNode;
}) {
  const { data: user } = useQuery({
    queryKey: SESSION_USER_QUERY_KEY,
    queryFn: async ({ signal }) => {
      const current = await fetchSessionUser(signal);
      if (current.id !== initialUser.id || current.role !== initialUser.role) {
        endSession('account-changed');
      }
      return current;
    },
    initialData: initialUser,
    refetchOnWindowFocus: 'always',
  });

  return (
    <SessionContext.Provider value={{ user, endSession }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error('An active session provider is required.');
  }
  return session;
}
