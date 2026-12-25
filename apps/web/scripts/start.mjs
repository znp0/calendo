import { cp } from 'node:fs/promises';

const appDirectory = new URL('../', import.meta.url);
const standaloneDirectory = new URL('.next/standalone/apps/web/', appDirectory);

// Standalone output omits assets that deployments may serve through a CDN.
await cp(
  new URL('public/', appDirectory),
  new URL('public/', standaloneDirectory),
  { recursive: true, force: true },
);
await cp(
  new URL('.next/static/', appDirectory),
  new URL('.next/static/', standaloneDirectory),
  { recursive: true, force: true },
);

process.env.HOSTNAME ??= '0.0.0.0';
process.env.PORT ??= '3000';

await import(new URL('server.js', standaloneDirectory).href);
