'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import {
  sectionTabClassName,
  sectionTabListClassName,
} from '@/components/ui/section-tab-styles';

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
      className={sectionTabListClassName}
    >
      {links.map(({ href, label }) => {
        const current = path === href;

        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? 'page' : undefined}
            className={sectionTabClassName}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
