'use client';

import Menu01Icon from '@hugeicons/core-free-icons/Menu01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { Brand } from '@/components/shell/app-frame';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useSession } from '@/features/account/session-provider';
import { SignOutButton } from '@/features/account/sign-out-button';
import { cn } from '@/lib/utils';

const dashboardLinks = [
  { href: '/', label: 'Dashboard' },
  { href: '/rooms', label: 'Rooms' },
  { href: '/calendar', label: 'Calendar' },
  { href: '/account', label: 'Account' },
] as const;
const adminLink = { href: '/admin', label: 'Administration' } as const;

function Navigation({
  mobile = false,
  onNavigate,
}: {
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const path = usePathname();
  const { user } = useSession();
  const links =
    user.role === 'ADMIN' ? [...dashboardLinks, adminLink] : dashboardLinks;

  return (
    <nav
      aria-label="Main navigation"
      className={
        mobile ? 'flex flex-col gap-1 px-4' : 'flex h-full items-stretch gap-6'
      }
    >
      {links.map(({ href, label }) => {
        const active =
          path === href || (href !== '/' && path.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            onNavigate={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-11 items-center text-base font-semibold hover:text-foreground focus-visible:outline-offset-[-3px]',
              mobile ? 'rounded-sm px-3 hover:bg-muted' : 'border-b-2 px-1',
              active
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground',
              mobile && active && 'bg-muted',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function DashboardHeader() {
  const { user } = useSession();
  const [navigationOpen, setNavigationOpen] = useState(false);

  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 min-[744px]:grid min-[744px]:min-h-20 min-[744px]:grid-cols-[1fr_auto_1fr]">
        <div className="justify-self-start">
          <Brand />
        </div>
        <div className="hidden self-stretch min-[744px]:block">
          <Navigation />
        </div>
        <div className="hidden min-w-0 items-center justify-end gap-4 min-[744px]:flex">
          <span className="hidden truncate text-sm font-medium min-[960px]:block">
            {user.name}
          </span>
          <SignOutButton />
        </div>
        <div className="min-[744px]:hidden">
          <Sheet open={navigationOpen} onOpenChange={setNavigationOpen}>
            <SheetTrigger
              aria-label="Open navigation"
              render={<Button variant="outline" size="icon" />}
            >
              <HugeiconsIcon
                icon={Menu01Icon}
                strokeWidth={2}
                aria-hidden="true"
              />
            </SheetTrigger>
            <SheetContent aria-describedby={undefined}>
              <SheetHeader>
                <SheetTitle>Navigation</SheetTitle>
              </SheetHeader>
              <Navigation mobile onNavigate={() => setNavigationOpen(false)} />
              <SheetFooter>
                <p className="break-words font-medium">{user.name}</p>
                <SignOutButton />
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
