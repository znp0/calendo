'use client';

import UserMultipleIcon from '@hugeicons/core-free-icons/UserMultipleIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchUserCount } from '@/features/account/account-api';
import { FormError, getFormError } from '@/features/account/form-error';
import { useSession } from '@/features/account/session-provider';

export function AdminRequired() {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="page-title">Administrator access required</h1>
      <Link href="/" className={buttonVariants({ variant: 'outline' })}>
        Back to dashboard
      </Link>
    </div>
  );
}

export function AdminOverview() {
  const { user } = useSession();
  const { data, error, isPending, isFetching, refetch } = useQuery({
    queryKey: ['users', 'total'],
    queryFn: ({ signal }) => fetchUserCount(signal),
    enabled: user.role === 'ADMIN',
  });

  if (user.role !== 'ADMIN') {
    return <AdminRequired />;
  }

  return (
    <div className="grid gap-8">
      <h1 className="page-title">Administration</h1>
      <Card className="max-w-md">
        <CardHeader>
          <div className="flex items-center gap-3">
            <HugeiconsIcon
              icon={UserMultipleIcon}
              aria-hidden="true"
              className="size-5"
            />
            <h2 className="text-base font-semibold">User accounts</h2>
          </div>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="flex flex-col items-start gap-3">
              <FormError
                message={getFormError(
                  error,
                  'Could not load the account count.',
                )}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void refetch()}
                disabled={isFetching}
              >
                Try again
              </Button>
            </div>
          )}
          {isPending && (
            <div role="status" aria-label="Loading account count">
              <Skeleton className="h-8 w-16" />
            </div>
          )}
          {!error && data !== undefined && (
            <p className="text-[1.75rem] font-bold tabular-nums">
              {new Intl.NumberFormat('en').format(data)}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
