import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import openapiTS, { astToString } from 'openapi-typescript';
import { format, resolveConfig } from 'prettier';

const directory = new URL('../src/lib/api/', import.meta.url);
const output = new URL('schema.d.ts', directory);
const run = promisify(execFile);
const { stdout: document } = await run(
  process.execPath,
  ['scripts/export-openapi.mjs'],
  {
    cwd: new URL('../../api/', import.meta.url),
    encoding: 'utf8',
  },
);
const ast = await openapiTS(JSON.parse(document), { alphabetize: true });
const generated = await format(
  `// Generated from the NestJS OpenAPI document by pnpm api:types.\n\n${astToString(ast)}`,
  {
    ...(await resolveConfig(fileURLToPath(output))),
    parser: 'typescript',
  },
);

if (process.argv.includes('--check')) {
  if ((await readFile(output, 'utf8')) !== generated) {
    console.error('Frontend API types are out of date. Run pnpm api:types.');
    process.exitCode = 1;
  }
} else {
  await mkdir(directory, { recursive: true });
  await writeFile(output, generated);
}
