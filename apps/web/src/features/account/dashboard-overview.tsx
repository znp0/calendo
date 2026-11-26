'use client';

import ArrowRight01Icon from '@hugeicons/core-free-icons/ArrowRight01Icon';
import ShieldCheckIcon from '@hugeicons/core-free-icons/ShieldCheckIcon';
import UserCircleIcon from '@hugeicons/core-free-icons/UserCircleIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useSession } from '@/features/account/session-provider';

export function DashboardOverview() {
  const { user } = useSession();

  return (
    <div className="grid gap-8">
      <header>
        <h1 className="page-title">Dashboard</h1>
        <p className="mt-2 break-words text-body">Welcome, {user.name}.</p>
      </header>
      <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
        <Link href="/account" className="group rounded-md">
          <Card className="h-full transition-colors group-hover:bg-muted">
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <HugeiconsIcon
                  icon={UserCircleIcon}
                  aria-hidden="true"
                  className="size-5"
                />
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  aria-hidden="true"
                  className="size-4 text-muted-foreground"
                />
              </div>
            </CardHeader>
            <CardContent>
              <h2 className="text-base font-semibold">Account settings</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                View your profile or change your password.
              </p>
            </CardContent>
          </Card>
        </Link>
        {user.role === 'ADMIN' && (
          <Link href="/admin" className="group rounded-md">
            <Card className="h-full transition-colors group-hover:bg-muted">
              <CardHeader>
                <div className="flex items-center justify-between gap-4">
                  <HugeiconsIcon
                    icon={ShieldCheckIcon}
                    aria-hidden="true"
                    className="size-5"
                  />
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    aria-hidden="true"
                    className="size-4 text-muted-foreground"
                  />
                </div>
              </CardHeader>
              <CardContent>
                <h2 className="text-base font-semibold">Administration</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  View the workspace account overview.
                </p>
              </CardContent>
            </Card>
          </Link>
        )}
      </div>
    </div>
  );
}
