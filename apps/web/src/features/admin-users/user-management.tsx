'use client';

import Add01Icon from '@hugeicons/core-free-icons/Add01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Empty, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { FormError, getFormError } from '@/features/account/form-error';
import { SESSION_USER_QUERY_KEY } from '@/features/account/session-client';
import { useSession } from '@/features/account/session-provider';
import { AdminRequired } from '@/features/admin-users/admin-required';
import { fetchUsers } from '@/features/admin-users/admin-users-api';
import type {
  UserAccount,
  UserFilters,
} from '@/features/admin-users/admin-users-api';
import { UserAccountDialog } from '@/features/admin-users/user-account-dialog';
import { UserFilterForm } from '@/features/admin-users/user-filters';
import {
  UserRecords,
  UserRecordsLoading,
} from '@/features/admin-users/user-records';
import type { UserRecordAction } from '@/features/admin-users/user-records';
import { UserStatusDialog } from '@/features/admin-users/user-status-dialog';

const USER_LIST_QUERY_KEY = ['admin', 'users'] as const;
const PAGE_SIZE = 20;
const numberFormat = new Intl.NumberFormat('en');

type UserAction =
  { kind: 'create' } | { kind: 'edit' | 'status'; account: UserAccount };

export function UserManagement() {
  const { user } = useSession();
  if (user.role !== 'ADMIN') {
    return <AdminRequired />;
  }

  return <UserDirectory />;
}

function UserDirectory() {
  const { user, endSession } = useSession();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<UserFilters>({});
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<UserAction | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const createButton = useRef<HTMLButtonElement>(null);
  const actionTrigger = useRef<HTMLButtonElement>(null);
  const { data, error, isFetching, isPending, isPlaceholderData, refetch } =
    useQuery({
      queryKey: [...USER_LIST_QUERY_KEY, filters, page],
      queryFn: ({ signal }) =>
        fetchUsers({ ...filters, page, pageSize: PAGE_SIZE }, signal),
      placeholderData: keepPreviousData,
    });

  function applyFilters(next: UserFilters) {
    setFilters(next);
    setPage(1);
  }

  function openAction(next: UserAction, trigger: HTMLButtonElement) {
    actionTrigger.current = trigger;
    setFeedback('');
    setAction(next);
    setDialogOpen(true);
  }

  const openRecordAction: UserRecordAction = (kind, account, trigger) => {
    openAction({ kind, account }, trigger);
  };

  function getFinalFocus() {
    const trigger = actionTrigger.current;
    if (trigger?.isConnected && trigger.getClientRects().length) {
      return trigger;
    }
    return createButton.current;
  }

  function onSaved(account: UserAccount, message: string) {
    setDialogOpen(false);
    setFeedback(message);

    if (account.id === user.id) {
      if (account.role !== user.role || account.status === 'INACTIVE') {
        endSession('account-changed');
        return;
      }
      void queryClient.invalidateQueries({ queryKey: SESSION_USER_QUERY_KEY });
    }

    const search = filters.search?.toLowerCase();
    if (
      (filters.role && filters.role !== account.role) ||
      (filters.status && filters.status !== account.status) ||
      (search &&
        ![account.name, account.email].some((value) =>
          value.toLowerCase().includes(search),
        ))
    ) {
      actionTrigger.current = null;
    }
    void queryClient.invalidateQueries({ queryKey: USER_LIST_QUERY_KEY });
  }

  const dialogProps = {
    open: dialogOpen,
    onClose: () => setDialogOpen(false),
    onOpenChangeComplete: (open: boolean) => {
      if (!open) {
        setAction(null);
      }
    },
    getFinalFocus,
    onSaved,
  };
  const loadingResults = isPending || isPlaceholderData;
  const pageCount = data ? Math.ceil(data.total / data.pageSize) : 0;

  return (
    <div className="grid gap-8">
      <h1 className="page-title">Administration</h1>
      <section
        aria-labelledby="user-accounts-title"
        className="grid min-w-0 gap-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2
              id="user-accounts-title"
              className="text-[1.3125rem] leading-[1.43] font-bold"
            >
              User accounts
            </h2>
            <p
              aria-live="polite"
              className="min-h-5 text-sm text-muted-foreground tabular-nums"
            >
              {data &&
                !loadingResults &&
                !error &&
                `${numberFormat.format(data.total)} ${data.total === 1 ? 'account' : 'accounts'}`}
            </p>
          </div>
          <Button
            ref={createButton}
            onClick={(event) =>
              openAction({ kind: 'create' }, event.currentTarget)
            }
          >
            <HugeiconsIcon
              icon={Add01Icon}
              strokeWidth={2}
              aria-hidden="true"
              data-icon="inline-start"
            />
            Create account
          </Button>
        </div>

        <UserFilterForm filters={filters} onApply={applyFilters} />

        <p
          role="status"
          className={feedback ? 'text-sm font-medium' : 'sr-only'}
        >
          {feedback}
        </p>

        <div
          className="overflow-hidden rounded-md border border-border"
          aria-busy={loadingResults}
        >
          {error && (
            <div className="flex flex-col items-start gap-3 p-4">
              <FormError
                message={getFormError(
                  error,
                  'Could not load user accounts. Try again.',
                )}
              />
              <Button
                variant="outline"
                size="sm"
                disabled={isFetching}
                onClick={() => void refetch()}
              >
                Try again
              </Button>
            </div>
          )}
          {loadingResults && <UserRecordsLoading />}
          {data &&
            !error &&
            !loadingResults &&
            (data.items.length ? (
              <UserRecords accounts={data.items} onAction={openRecordAction} />
            ) : (
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>
                    {page > 1
                      ? 'No accounts on this page.'
                      : 'No accounts match your filters.'}
                  </EmptyTitle>
                </EmptyHeader>
              </Empty>
            ))}
          {data && !error && (pageCount > 1 || page > 1) && (
            <nav
              aria-label="User account pages"
              className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2"
            >
              <span className="text-sm text-muted-foreground tabular-nums">
                Page {page}
              </span>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1 || loadingResults}
                  onClick={() =>
                    setPage(Math.max(1, Math.min(page - 1, pageCount)))
                  }
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pageCount || loadingResults}
                  onClick={() => setPage(page + 1)}
                >
                  Next
                </Button>
              </div>
            </nav>
          )}
        </div>
      </section>

      {action?.kind === 'create' && <UserAccountDialog {...dialogProps} />}
      {action?.kind === 'edit' && (
        <UserAccountDialog {...dialogProps} account={action.account} />
      )}
      {action?.kind === 'status' && (
        <UserStatusDialog {...dialogProps} account={action.account} />
      )}
    </div>
  );
}
