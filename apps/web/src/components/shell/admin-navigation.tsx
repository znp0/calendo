'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const links = [
  { href: '/admin', label: 'Users' },
  { href: '/admin/rooms', label: 'Room management' },
  { href: '/admin/bookings', label: 'All bookings' },
] as const;

export function AdminNavigation() {
  const path = usePathname();

  return (
    <nav
      aria-label="Administration sections"
      className="flex flex-wrap gap-x-5 border-b border-border"
    >
      {links.map(({ href, label }) => {
        const current = path === href;

        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? 'page' : undefined}
            className={cn(
              'flex min-h-11 items-center border-b-2 px-1 text-sm font-semibold hover:text-foreground focus-visible:outline-offset-[-3px]',
              current
                ? 'border-foreground text-foreground'
                : 'border-transparent text-muted-foreground',
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
