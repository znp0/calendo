import { exerciseIds } from '@/lib/curriculum';

export type ExerciseNote = {
  prediction: string;
  evidence: string;
  explanation: string;
};
export type LearningProgress = {
  version: 1;
  completed: string[];
  notes: Record<string, ExerciseNote>;
};

export const storageKey = 'calendo-learn:v1';
export const emptyNote: ExerciseNote = {
  prediction: '',
  evidence: '',
  explanation: '',
};
export const emptyProgress: LearningProgress = {
  version: 1,
  completed: [],
  notes: {},
};
const allowed = new Set([...exerciseIds, 'capstone']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseProgress(raw: string | null): LearningProgress {
  if (!raw) {
    return emptyProgress;
  }
  const value: unknown = JSON.parse(raw);
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    !Array.isArray(value.completed) ||
    !isRecord(value.notes)
  ) {
    throw new Error('Saved learning data has an unsupported format.');
  }
  const completed = [
    ...new Set(
      value.completed.filter(
        (id): id is string => typeof id === 'string' && allowed.has(id),
      ),
    ),
  ];
  const notes: Record<string, ExerciseNote> = {};
  for (const [id, note] of Object.entries(value.notes)) {
    if (
      allowed.has(id) &&
      isRecord(note) &&
      typeof note.prediction === 'string' &&
      typeof note.evidence === 'string' &&
      typeof note.explanation === 'string'
    ) {
      notes[id] = {
        prediction: note.prediction,
        evidence: note.evidence,
        explanation: note.explanation,
      };
    }
  }
  return { version: 1, completed, notes };
}

export function updateCompletion(
  progress: LearningProgress,
  id: string,
): LearningProgress {
  if (!allowed.has(id)) {
    return progress;
  }
  return {
    ...progress,
    completed: progress.completed.includes(id)
      ? progress.completed.filter((item) => item !== id)
      : [...progress.completed, id],
  };
}

export function completedCount(progress: LearningProgress): number {
  return progress.completed.filter((id) => exerciseIds.includes(id)).length;
}
