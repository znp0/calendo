'use client';

import Calendar03Icon from '@hugeicons/core-free-icons/Calendar03Icon';
import Home01Icon from '@hugeicons/core-free-icons/Home01Icon';
import Door01Icon from '@hugeicons/core-free-icons/Door01Icon';
import Bookmark02Icon from '@hugeicons/core-free-icons/Bookmark02Icon';
import UserCircleIcon from '@hugeicons/core-free-icons/UserCircleIcon';
import ShieldCheckIcon from '@hugeicons/core-free-icons/ShieldCheckIcon';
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
  { href: '/', label: 'Dashboard', icon: Home01Icon },
  { href: '/rooms', label: 'Rooms', icon: Door01Icon },
  { href: '/calendar', label: 'Calendar', icon: Calendar03Icon },
  { href: '/bookings', label: 'My bookings', icon: Bookmark02Icon },
  { href: '/account', label: 'Account', icon: UserCircleIcon },
] as const;
const adminLink = {
  href: '/admin',
  label: 'Administration',
  icon: ShieldCheckIcon,
} as const;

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
      className={mobile ? 'flex flex-col gap-1 px-4' : 'flex flex-col gap-1.5'}
    >
      {links.map(({ href, label, icon }) => {
        const active =
          path === href || (href !== '/' && path.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            onNavigate={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-12 items-center gap-3 rounded-sm px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-offset-[-3px]',
              active
                ? 'bg-primary-disabled/40 text-primary-active'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <HugeiconsIcon
              icon={icon}
              aria-hidden="true"
              className="size-5 shrink-0"
            />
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
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-border bg-card min-[960px]:block">
        <div className="sticky top-0 flex h-dvh flex-col gap-8 overflow-y-auto px-5 py-7">
          <Brand />
          <Navigation />
          <div className="mt-auto grid gap-4 border-t border-border pt-5">
            <div className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary font-semibold"
              >
                {user.name.slice(0, 1)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className="text-xs text-muted-foreground">
                  {user.role === 'ADMIN' ? 'Administrator' : 'Workspace member'}
                </p>
              </div>
            </div>
            <SignOutButton />
          </div>
        </div>
      </aside>
      <header className="border-b border-border bg-card min-[960px]:hidden">
        <div className="flex min-h-20 items-center justify-between gap-4 px-4 sm:px-6">
          <Brand />
          <div className="flex items-center gap-3 min-[960px]:hidden">
            <span className="max-w-24 text-right text-xs text-muted-foreground">
              Vietnam time (UTC+7)
            </span>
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
                <Navigation
                  mobile
                  onNavigate={() => setNavigationOpen(false)}
                />
                <SheetFooter>
                  <p className="break-words font-medium">{user.name}</p>
                  <SignOutButton />
                </SheetFooter>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
    </>
  );
}
