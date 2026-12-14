import type { KnowledgeQuestion } from '@/components/knowledge-check';

export const questions: Record<string, KnowledgeQuestion> = {
  linux: {
    question:
      'You export a new environment value after a server has started. What happens to the running process?',
    options: [
      'Its environment updates immediately.',
      'It keeps its existing environment until it is restarted with the new value.',
      'Linux stops the process automatically.',
    ],
    answer: 1,
    explanation:
      'A process inherits its environment when it starts. Exporting a variable affects future child processes, not a server already running.',
  },
  docker: {
    question:
      'You remove a database container and create a replacement using the same named volume. Where is its retained data?',
    options: [
      'In the removed container’s writable layer.',
      'In the named volume, which has a separate lifecycle.',
      'Inside the Dockerfile.',
    ],
    answer: 1,
    explanation:
      'Named volumes survive container replacement unless explicitly removed. They do not protect you against deleting rows from the database; recovery still needs a backup.',
  },
  networking: {
    question: 'Inside the API container, what does localhost identify?',
    options: [
      'The PostgreSQL container.',
      'The physical Linux host.',
      'The API container’s own network namespace.',
    ],
    answer: 2,
    explanation:
      'Loopback belongs to the current network namespace. The API reaches PostgreSQL through its service name and shared network, not through localhost.',
  },
  compose: {
    question:
      'The API’s liveness passes but readiness fails. What could explain this?',
    options: [
      'The API can handle HTTP but cannot query its database.',
      'The browser has completed a booking successfully.',
      'Every dependency is healthy.',
    ],
    answer: 0,
    explanation:
      'Calendo’s readiness performs a database query. Liveness only proves that the API can serve its health response. A user journey needs separate verification.',
  },
  ci: {
    question:
      'A container smoke gate fails, then its diagnostic command succeeds. Which exit status should the gate return?',
    options: [
      'Success, because diagnostics worked.',
      'The original failing status.',
      'Whatever the final log command returns.',
    ],
    answer: 1,
    explanation:
      'Collecting evidence must not turn a failing release check into success. Capture the original status before diagnostics and return it afterward.',
  },
  delivery: {
    question:
      'Which reference selects the exact image content that passed your tests?',
    options: [
      'A movable latest tag.',
      'A timestamp in your deployment notes.',
      'The recorded repository digest.',
    ],
    answer: 2,
    explanation:
      'A digest identifies image content. Tags can move. Record the source revision too, but do not rebuild new source while claiming to promote the tested artifact.',
  },
  recovery: {
    question:
      'A restored backup lacks a booking created after the backup. What does this demonstrate?',
    options: [
      'Every backup is corrupted.',
      'The backup’s recovery point excludes later writes.',
      'A named volume can undo any database write.',
    ],
    answer: 1,
    explanation:
      'A backup is a snapshot at a point in time. Later writes are not included. RPO describes acceptable lost data; a recovery decision must account for those writes.',
  },
  operations: {
    question:
      'Caddy responds with 502 after the API stops. What should you inspect first?',
    options: [
      'The API upstream, process, and listening port.',
      'The user’s password policy.',
      'Only the browser’s CSS.',
    ],
    answer: 0,
    explanation:
      'The request reached Caddy, but Caddy could not get a valid upstream response. Inspect the API boundary before changing unrelated services.',
  },
};
