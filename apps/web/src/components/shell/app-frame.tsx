import Link from 'next/link';
import type { ReactNode } from 'react';

export function Brand() {
  return (
    <Link
      href="/"
      className="brand inline-flex min-h-11 shrink-0 items-center gap-2.5 tracking-tight"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        className="size-8 text-primary-active"
        fill="none"
      >
        <rect
          x="3"
          y="5"
          width="26"
          height="24"
          rx="7"
          stroke="currentColor"
          strokeWidth="2.5"
        />
        <path
          d="M10 3v6m12-6v6M4 13h24m-18 7 4 4 8-8"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      Calendo
    </Link>
  );
}

export function AppFrame({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh flex-col">{children}</div>;
}

export function GuestHeader() {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 min-[744px]:min-h-20">
        <Brand />
        <span className="text-right text-xs text-muted-foreground">
          All schedules use Vietnam time (UTC+7).
        </span>
      </div>
    </header>
  );
}
