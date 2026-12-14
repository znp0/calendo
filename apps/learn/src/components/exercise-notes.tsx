'use client';

import { Check, Circle, NotebookPen } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { useProgress } from '@/components/progress-provider';
import { Button } from '@/components/ui/button';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { emptyNote } from '@/lib/progress';
import type { ExerciseNote } from '@/lib/progress';

const noteFields: {
  key: keyof ExerciseNote;
  title: string;
  placeholder: string;
}[] = [
  {
    key: 'prediction',
    title: 'Your prediction',
    placeholder: 'What do you expect, and why?',
  },
  {
    key: 'evidence',
    title: 'What you observed',
    placeholder:
      'Record commands, exit statuses, and relevant output. Leave out credentials.',
  },
  {
    key: 'explanation',
    title: 'Your explanation',
    placeholder:
      'What caused the result? What other failure could look similar?',
  },
];

export function ExerciseNotes({ id, hint }: { id: string; hint?: ReactNode }) {
  const { progress, ready, error, saveNote, toggleComplete } = useProgress();
  const [showNotes, setShowNotes] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const note = progress.notes[id] ?? emptyNote;
  const done = progress.completed.includes(id);

  return (
    <div>
      <div className="exercise-actions">
        <Button
          variant={done ? 'secondary' : 'default'}
          disabled={!ready}
          onClick={() => toggleComplete(id)}
          aria-pressed={done}
        >
          {done ? (
            <Check data-icon="inline-start" />
          ) : (
            <Circle data-icon="inline-start" />
          )}
          {done ? 'Completed — undo' : 'Mark as understood'}
        </Button>
        <Button
          variant="outline"
          onClick={() => setShowNotes(!showNotes)}
          aria-expanded={showNotes}
          aria-controls={`notes-${id}`}
        >
          <NotebookPen data-icon="inline-start" />
          {showNotes ? 'Close notes' : 'Write your observations'}
        </Button>
        {hint ? (
          <Button
            variant="ghost"
            onClick={() => setShowHint(!showHint)}
            aria-expanded={showHint}
            aria-controls={`hint-${id}`}
          >
            {showHint ? 'Hide explanation' : 'Show hints & explanation'}
          </Button>
        ) : null}
      </div>
      {showHint ? (
        <div id={`hint-${id}`} className="hint-panel">
          {hint}
        </div>
      ) : null}
      {showNotes ? (
        <section
          id={`notes-${id}`}
          className="exercise-notes"
          aria-label={`Notes for exercise ${id}`}
        >
          <h3>Make the experiment yours.</h3>
          <p>
            Saved on this browser as you type. Keep passwords, cookies, and
            tokens out of your notes.
          </p>
          <FieldGroup className="notes-fields">
            {noteFields.map(({ key, title, placeholder }) => (
              <Field key={key}>
                <FieldLabel htmlFor={`${id}-${key}`}>{title}</FieldLabel>
                <Textarea
                  id={`${id}-${key}`}
                  disabled={!ready}
                  value={note[key]}
                  onChange={(event) =>
                    saveNote(id, { ...note, [key]: event.target.value })
                  }
                  placeholder={placeholder}
                  rows={3}
                />
              </Field>
            ))}
          </FieldGroup>
          <p className="save-status" role="status">
            {error ??
              (ready ? 'Saved on this browser.' : 'Loading your notes…')}
          </p>
        </section>
      ) : null}
      {error && !showNotes ? (
        <p className="storage-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
