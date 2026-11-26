import Link from 'next/link';
import type { ReactNode } from 'react';

export function Brand() {
  return (
    <Link href="/" className="brand inline-flex min-h-11 shrink-0 items-center">
      Calendo
    </Link>
  );
}

export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      {children}
      <footer className="border-t border-border px-4 py-5 text-sm text-muted-foreground sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-x-6 gap-y-2">
          <span>Calendo</span>
          <span>All schedules use Vietnam time (UTC+7).</span>
        </div>
      </footer>
    </div>
  );
}

export function GuestHeader() {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center px-4 sm:px-6 min-[744px]:min-h-20">
        <Brand />
      </div>
    </header>
  );
}
