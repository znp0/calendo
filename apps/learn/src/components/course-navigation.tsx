'use client';

import {
  BookOpen,
  Check,
  FlaskConical,
  GraduationCap,
  LayoutDashboard,
  NotebookPen,
  Search,
  Terminal,
  Menu,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { cn } from 'cn';

import { useProgress } from '@/components/progress-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { completedCount } from '@/lib/progress';
import { modules } from '@/lib/curriculum';

const links = [
  { href: '/', title: 'Overview', icon: LayoutDashboard },
  { href: '/playground', title: 'Concept playground', icon: FlaskConical },
  { href: '/notebook', title: 'Your notebook', icon: NotebookPen },
];

export function CourseNavigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { progress, ready } = useProgress();
  const count = completedCount(progress);

  return (
    <>
      <Link
        href="/"
        className="brand"
        onClick={onNavigate}
        aria-label="Calendo Learn home"
      >
        <span className="brand-mark">
          <Terminal aria-hidden="true" />
        </span>
        <span>
          calendo<span className="brand-subtitle">learn by doing</span>
        </span>
      </Link>
      <nav aria-label="Learning navigation" className="primary-navigation">
        {links.map(({ href, title, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn('nav-link', pathname === href && 'active')}
            aria-current={pathname === href ? 'page' : undefined}
          >
            <Icon aria-hidden="true" />
            {title}
          </Link>
        ))}
      </nav>
      <div className="course-navigation-heading">
        <span>Your learning path</span>
        <span>8 modules</span>
      </div>
      <nav aria-label="Course modules" className="module-navigation">
        {modules.map((lesson) => {
          const href = `/lessons/${lesson.slug}`;
          const done = lesson.exerciseIds.every((id) =>
            progress.completed.includes(id),
          );
          return (
            <Link
              href={href}
              key={lesson.slug}
              onClick={onNavigate}
              className={cn('module-nav-link', pathname === href && 'active')}
              aria-current={pathname === href ? 'page' : undefined}
            >
              <span className={cn('module-number', done && 'complete')}>
                {done ? (
                  <Check aria-label="Completed" />
                ) : (
                  String(lesson.number).padStart(2, '0')
                )}
              </span>
              <span>{lesson.title}</span>
            </Link>
          );
        })}
      </nav>
      <div className="sidebar-bottom">
        <Link
          href="/resources/capstone"
          className="capstone-link"
          onClick={onNavigate}
        >
          <GraduationCap aria-hidden="true" />
          <span>
            Your final rehearsal<small>Put the pieces together</small>
          </span>
        </Link>
        <div className="sidebar-progress">
          <div>
            <span>Course progress</span>
            <strong>{ready ? count : 0}/24</strong>
          </div>
          <progress max={24} value={count} aria-label="Completed exercises" />
          <small>One experiment at a time.</small>
        </div>
        <Link
          href="/resources/setup"
          className="setup-link"
          onClick={onNavigate}
        >
          <BookOpen aria-hidden="true" />
          Lab setup & resources
        </Link>
      </div>
    </>
  );
}

export function CourseHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const lesson = modules.find((entry) => pathname === `/lessons/${entry.slug}`);
  let title = 'Your learning space';
  if (lesson) {
    title = lesson.title;
  }
  if (pathname === '/notebook') {
    title = 'Your notebook';
  }
  if (pathname === '/playground') {
    title = 'Concept playground';
  }

  return (
    <header className="workspace-header">
      <div className="header-location">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={
              <Button
                variant="outline"
                size="icon"
                className="mobile-menu"
                aria-label="Open course menu"
              />
            }
          >
            <Menu />
          </SheetTrigger>
          <SheetContent side="left" className="mobile-navigation">
            <SheetHeader className="sr-only">
              <SheetTitle>Course navigation</SheetTitle>
              <SheetDescription>
                Choose a lesson or open your notebook.
              </SheetDescription>
            </SheetHeader>
            <CourseNavigation onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
        <span className="header-course">DevOps, in practice</span>
        <span className="header-divider">/</span>
        <span className="header-page">{title}</span>
      </div>
      <form action="/search" role="search" className="global-search">
        <Search aria-hidden="true" />
        <Input
          type="search"
          name="q"
          minLength={2}
          maxLength={120}
          aria-label="Search lessons and exercises"
          placeholder="Find a concept…"
        />
        <Button variant="ghost" type="submit" size="sm">
          Search
        </Button>
      </form>
    </header>
  );
}
