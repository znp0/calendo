'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import {
  emptyProgress,
  parseProgress,
  storageKey,
  updateCompletion,
} from '@/lib/progress';
import type { ExerciseNote, LearningProgress } from '@/lib/progress';

type ProgressContextValue = {
  progress: LearningProgress;
  ready: boolean;
  error: string | null;
  toggleComplete: (id: string) => void;
  saveNote: (id: string, note: ExerciseNote) => void;
  reset: () => void;
};

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<LearningProgress>(emptyProgress);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef<LearningProgress>(emptyProgress);

  useEffect(() => {
    function load() {
      try {
        const next = parseProgress(localStorage.getItem(storageKey));
        latest.current = next;
        setProgress(next);
        setError(null);
      } catch {
        setError(
          'Saved data could not be read. Your work stays available in this session; export it before resetting.',
        );
      }
      setReady(true);
    }
    function onStorage(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) {
        load();
      }
    }
    load();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const persist = useCallback((next: LearningProgress) => {
    latest.current = next;
    setProgress(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setError(null);
    } catch {
      setError(
        'Browser storage is unavailable. Your changes are kept for this session. Export your notebook before leaving.',
      );
    }
  }, []);

  const toggleComplete = useCallback(
    (id: string) => {
      persist(updateCompletion(latest.current, id));
    },
    [persist],
  );

  const saveNote = useCallback(
    (id: string, note: ExerciseNote) => {
      persist({
        ...latest.current,
        notes: { ...latest.current.notes, [id]: note },
      });
    },
    [persist],
  );

  const reset = useCallback(
    () => persist({ version: 1, completed: [], notes: {} }),
    [persist],
  );

  return (
    <ProgressContext
      value={{ progress, ready, error, toggleComplete, saveNote, reset }}
    >
      {children}
    </ProgressContext>
  );
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) {
    throw new Error('Learning progress requires its provider.');
  }
  return context;
}
