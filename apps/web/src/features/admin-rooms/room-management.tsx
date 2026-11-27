'use client';

import Add01Icon from '@hugeicons/core-free-icons/Add01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import type { SubmitEvent } from 'react';

import { AdminRequired } from '@/components/shell/admin-required';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { InputField } from '@/components/ui/input-field';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { FormError, getFormError } from '@/features/account/form-error';
import { useSession } from '@/features/account/session-provider';
import { RoomEditor } from '@/features/admin-rooms/room-editor';
import {
  RoomRecords,
  RoomRecordsLoading,
} from '@/features/admin-rooms/room-records';
import { RoomStatusDialog } from '@/features/admin-rooms/room-status-dialog';
import { fetchRooms, ROOMS_QUERY_KEY } from '@/features/rooms/rooms-api';
import type { Room } from '@/features/rooms/rooms-api';

const ROOM_LIST_QUERY_KEY = [...ROOMS_QUERY_KEY, 'admin'] as const;
const PAGE_SIZE = 20;
const numberFormat = new Intl.NumberFormat('en');

type RoomFilters = { name: string; status: Room['status'] | 'ALL' };
const initialFilters: RoomFilters = { name: '', status: 'ALL' };

type RoomAction = { kind: 'create' } | { kind: 'edit' | 'status'; room: Room };

export interface RoomDialogProps {
  open: boolean;
  onClose: () => void;
  onOpenChangeComplete: (open: boolean) => void;
  getFinalFocus: () => HTMLElement | null;
  onSaved: (room: Room, message: string) => void;
}

export function RoomManagement() {
  const { user } = useSession();
  return user.role === 'ADMIN' ? <RoomDirectory /> : <AdminRequired />;
}

function RoomDirectory() {
  const statusId = useId();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<RoomAction | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const createButton = useRef<HTMLButtonElement>(null);
  const actionTrigger = useRef<HTMLButtonElement>(null);
  const { data, error, isFetching, isPending, isPlaceholderData, refetch } =
    useQuery({
      queryKey: [...ROOM_LIST_QUERY_KEY, filters, page],
      queryFn: ({ signal }) =>
        fetchRooms(
          {
            name: filters.name || undefined,
            status: filters.status,
            page,
            pageSize: PAGE_SIZE,
          },
          signal,
        ),
      placeholderData: keepPreviousData,
    });
  const loading = isPending || isPlaceholderData;
  const filtered = Boolean(filters.name || filters.status !== 'ALL');
  const pageCount = data ? Math.ceil(data.total / data.pageSize) : 0;
  let emptyTitle = 'No rooms yet.';
  if (page > 1) {
    emptyTitle = 'No rooms on this page.';
  } else if (filtered) {
    emptyTitle = 'No rooms match your filters.';
  }

  function applyFilters(next: RoomFilters) {
    setFilters(next);
    setPage(1);
    setFeedback('');
  }

  function submitFilters(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const status = form.get('status');
    applyFilters({
      name,
      status: status === 'ACTIVE' || status === 'INACTIVE' ? status : 'ALL',
    });
  }

  function openAction(next: RoomAction, trigger: HTMLButtonElement) {
    actionTrigger.current = trigger;
    setFeedback('');
    setAction(next);
    setDialogOpen(true);
  }

  const dialogProps: RoomDialogProps = {
    open: dialogOpen,
    onClose: () => setDialogOpen(false),
    onOpenChangeComplete: (open) => {
      if (!open) {
        setAction(null);
      }
    },
    getFinalFocus: () => {
      const trigger = actionTrigger.current;
      if (trigger?.isConnected && trigger.getClientRects().length) {
        return trigger;
      }
      return createButton.current;
    },
    onSaved: (room, message) => {
      const nameChanged =
        action?.kind === 'edit' && action.room.name !== room.name;
      if (
        (nameChanged && (pageCount > 1 || filters.name)) ||
        (filters.status !== 'ALL' && filters.status !== room.status)
      ) {
        actionTrigger.current = null;
      }

      setDialogOpen(false);
      setFeedback(message);
      void queryClient.invalidateQueries({ queryKey: ROOMS_QUERY_KEY });
    },
  };

  return (
    <section
      aria-labelledby="room-management-title"
      className="grid min-w-0 gap-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2
            id="room-management-title"
            className="text-[1.3125rem] leading-[1.43] font-bold"
          >
            Room management
          </h2>
          <p
            aria-live="polite"
            className="min-h-5 text-sm text-muted-foreground tabular-nums"
          >
            {data &&
              !loading &&
              !error &&
              `${numberFormat.format(data.total)} ${data.total === 1 ? 'room' : 'rooms'}`}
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
          Create room
        </Button>
      </div>

      <form
        role="search"
        aria-label="Filter rooms"
        onSubmit={submitFilters}
        onReset={() => applyFilters(initialFilters)}
      >
        <FieldGroup className="min-[744px]:grid min-[744px]:grid-cols-[minmax(0,2fr)_minmax(9rem,1fr)_auto] min-[744px]:items-end">
          <InputField
            label="Search by room name"
            name="name"
            type="search"
            maxLength={128}
          />
          <Field>
            <FieldLabel htmlFor={statusId}>Status</FieldLabel>
            <NativeSelect id={statusId} name="status" className="w-full">
              <NativeSelectOption value="ALL">All statuses</NativeSelectOption>
              <NativeSelectOption value="ACTIVE">Active</NativeSelectOption>
              <NativeSelectOption value="INACTIVE">Inactive</NativeSelectOption>
            </NativeSelect>
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="outline">
              Apply filters
            </Button>
            <Button
              type="reset"
              size="sm"
              variant="secondary"
              disabled={!filtered}
            >
              Clear filters
            </Button>
          </div>
        </FieldGroup>
      </form>

      <p role="status" className={feedback ? 'text-sm font-medium' : 'sr-only'}>
        {feedback}
      </p>

      <div
        className="overflow-hidden rounded-md border border-border"
        aria-busy={loading}
      >
        {error && (
          <div className="flex flex-col items-start gap-3 p-4">
            <FormError
              message={getFormError(error, 'Could not load rooms. Try again.')}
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
        {loading && <RoomRecordsLoading />}
        {data &&
          !error &&
          !loading &&
          (data.items.length ? (
            <RoomRecords
              rooms={data.items}
              onAction={(kind, room, trigger) =>
                openAction({ kind, room }, trigger)
              }
            />
          ) : (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{emptyTitle}</EmptyTitle>
                {page === 1 && !filtered && (
                  <EmptyDescription>
                    Create a room to add it here.
                  </EmptyDescription>
                )}
              </EmptyHeader>
            </Empty>
          ))}
        {data && !error && (pageCount > 1 || page > 1) && (
          <nav
            aria-label="Room pages"
            className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-2"
          >
            <span className="text-sm text-muted-foreground tabular-nums">
              Page {page}
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1 || loading}
                onClick={() =>
                  setPage(Math.max(1, Math.min(page - 1, pageCount)))
                }
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pageCount || loading}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </nav>
        )}
      </div>

      {action?.kind === 'create' && <RoomEditor {...dialogProps} />}
      {action?.kind === 'edit' && (
        <RoomEditor {...dialogProps} room={action.room} />
      )}
      {action?.kind === 'status' && (
        <RoomStatusDialog {...dialogProps} room={action.room} />
      )}
    </section>
  );
}
