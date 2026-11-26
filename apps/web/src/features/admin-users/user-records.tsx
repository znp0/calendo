import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { UserAccount } from '@/features/admin-users/admin-users-api';
import {
  USER_ROLE_LABELS,
  USER_STATUS_LABELS,
} from '@/features/admin-users/user-options';

export type UserRecordAction = (
  kind: 'edit' | 'status',
  account: UserAccount,
  trigger: HTMLButtonElement,
) => void;

function AccountStatus({ status }: { status: UserAccount['status'] }) {
  return (
    <Badge variant={status === 'ACTIVE' ? 'active' : 'outline'}>
      {USER_STATUS_LABELS[status]}
    </Badge>
  );
}

function RecordActions({
  account,
  onAction,
}: {
  account: UserAccount;
  onAction: UserRecordAction;
}) {
  const isActive = account.status === 'ACTIVE';
  const statusAction = isActive ? 'Deactivate' : 'Activate';

  return (
    <div className="flex flex-wrap gap-2 min-[744px]:flex-nowrap min-[744px]:justify-end">
      <Button
        variant="secondary"
        size="sm"
        className="px-2.5"
        aria-label={`Edit ${account.name}`}
        onClick={(event) => onAction('edit', account, event.currentTarget)}
      >
        Edit
      </Button>
      <Button
        variant={isActive ? 'destructive' : 'secondary'}
        size="sm"
        className="px-2.5"
        aria-label={`${statusAction} ${account.name}`}
        onClick={(event) => onAction('status', account, event.currentTarget)}
      >
        {statusAction}
      </Button>
    </div>
  );
}

export function UserRecords({
  accounts,
  onAction,
}: {
  accounts: UserAccount[];
  onAction: UserRecordAction;
}) {
  return (
    <>
      <div className="hidden min-[744px]:block">
        <Table className="table-fixed">
          <TableCaption className="sr-only">User accounts</TableCaption>
          <TableHeader className="bg-secondary">
            <TableRow>
              <TableHead scope="col" className="w-1/4 ps-4">
                Name
              </TableHead>
              <TableHead scope="col">Email</TableHead>
              <TableHead scope="col" className="w-32">
                Role
              </TableHead>
              <TableHead scope="col" className="w-20">
                Status
              </TableHead>
              <TableHead scope="col" className="w-48 pe-4 text-right">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.map((account) => (
              <TableRow key={account.id}>
                <TableCell className="ps-4 wrap-anywhere font-semibold whitespace-normal">
                  {account.name}
                </TableCell>
                <TableCell className="wrap-anywhere whitespace-normal text-muted-foreground">
                  {account.email}
                </TableCell>
                <TableCell>{USER_ROLE_LABELS[account.role]}</TableCell>
                <TableCell>
                  <AccountStatus status={account.status} />
                </TableCell>
                <TableCell className="pe-4">
                  <RecordActions account={account} onAction={onAction} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul
        aria-label="User accounts"
        className="divide-y divide-border min-[744px]:hidden"
      >
        {accounts.map((account) => (
          <li key={account.id} className="flex flex-col gap-3 p-4">
            <div className="min-w-0 wrap-anywhere">
              <p className="font-semibold">{account.name}</p>
              <p className="text-sm text-muted-foreground">{account.email}</p>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Role</dt>
                <dd>{USER_ROLE_LABELS[account.role]}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <AccountStatus status={account.status} />
                </dd>
              </div>
            </dl>
            <RecordActions account={account} onAction={onAction} />
          </li>
        ))}
      </ul>
    </>
  );
}

export function UserRecordsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading user accounts"
      className="divide-y divide-border"
    >
      {[1, 2, 3].map((row) => (
        <div
          key={row}
          aria-hidden="true"
          className="grid min-h-20 gap-3 p-4 min-[744px]:grid-cols-4 min-[744px]:items-center"
        >
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="hidden h-4 w-16 min-[744px]:block" />
          <Skeleton className="hidden h-4 w-12 min-[744px]:block" />
        </div>
      ))}
    </div>
  );
}
