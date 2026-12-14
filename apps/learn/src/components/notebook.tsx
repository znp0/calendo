'use client';

import { Download, NotebookPen } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { ButtonLink } from '@/components/button-link';
import { useProgress } from '@/components/progress-provider';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { exerciseAnchor, modules } from '@/lib/curriculum';
import { completedCount, emptyNote } from '@/lib/progress';

const entries = [
  ...modules.flatMap((module) =>
    module.exerciseIds.map((id) => ({
      id,
      title: `${module.title} · Exercise ${id}`,
      href: `/lessons/${module.slug}?view=exercises&exercise=${id}#${exerciseAnchor(id)}`,
    })),
  ),
  { id: 'capstone', title: 'Final rehearsal', href: '/resources/capstone' },
];

export function Notebook() {
  const { progress, ready, error, reset } = useProgress();
  const [confirmReset, setConfirmReset] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const visible = entries.filter(
    ({ id }) =>
      progress.completed.includes(id) ||
      Object.values(progress.notes[id] ?? emptyNote).some(
        (value) => value.trim().length > 0,
      ),
  );

  function exportNotebook() {
    try {
      const blob = new Blob([JSON.stringify(progress, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `calendo-learning-notebook-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportMessage(
        'Notebook exported. Keep the downloaded file somewhere you can find it.',
      );
    } catch {
      setExportMessage(
        'The download could not start. You can still copy your notes from this page.',
      );
    }
  }

  if (!ready) {
    return (
      <div
        className="loading-content"
        role="status"
        aria-label="Loading notebook"
      >
        <Skeleton className="h-16 w-3/4" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  return (
    <section>
      <header className="page-heading">
        <Badge variant="secondary">
          <NotebookPen data-icon="inline-start" />
          Your field notes
        </Badge>
        <h1>Keep the “why” with the command.</h1>
        <p>
          Your predictions, observations, and explanations live here. Saved on
          this browser, with an export you can keep.
        </p>
      </header>
      {error ? (
        <p className="storage-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="notebook-toolbar">
        <span className="notebook-summary">
          {completedCount(progress)} of 24 exercises understood ·{' '}
          {visible.length} notebook entries
        </span>
        <Button variant="outline" onClick={exportNotebook}>
          <Download data-icon="inline-start" />
          Export notebook
        </Button>
        <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
          <AlertDialogTrigger render={<Button variant="ghost" />}>
            Reset learning data
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Reset your learning data?</AlertDialogTitle>
              <AlertDialogDescription>
                This removes this course’s notes and completion marks from this
                browser. Export your notebook first if you want to keep them.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep my notes</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => {
                  reset();
                  setConfirmReset(false);
                }}
              >
                Reset notes and progress
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      <p className="save-status" role="status">
        {exportMessage}
      </p>
      {visible.length > 0 ? (
        <div className="notebook-list">
          {visible.map(({ id, title, href }) => {
            const note = progress.notes[id] ?? emptyNote;
            return (
              <article key={id} className="notebook-entry">
                <Badge
                  variant={
                    progress.completed.includes(id) ? 'secondary' : 'outline'
                  }
                >
                  {progress.completed.includes(id)
                    ? 'Understood'
                    : 'In progress'}
                </Badge>
                <h2>{title}</h2>
                {Object.entries(note)
                  .filter(([, value]) => value.trim())
                  .map(([key, value]) => (
                    <div key={key}>
                      <h3>
                        {
                          {
                            prediction: 'Prediction',
                            evidence: 'Observed evidence',
                            explanation: 'Explanation',
                          }[key]
                        }
                      </h3>
                      <p className="notes-preview">{value}</p>
                    </div>
                  ))}
                <Link href={href} className="text-link">
                  Return to this exercise
                </Link>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty className="notebook-empty">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <NotebookPen />
            </EmptyMedia>
            <EmptyTitle>Your first observation belongs here.</EmptyTitle>
            <EmptyDescription>
              Open an exercise and choose “Write your observations”. Start with
              a prediction, then come back with evidence.
            </EmptyDescription>
          </EmptyHeader>
          <ButtonLink href="/lessons/linux?view=exercises">
            Try the first exercise
          </ButtonLink>
        </Empty>
      )}
    </section>
  );
}
