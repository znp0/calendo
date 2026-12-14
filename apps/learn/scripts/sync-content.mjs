import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const catalog = JSON.parse(
  await readFile(new URL('src/content/catalog.json', root), 'utf8'),
);
const entries = [...catalog.modules, ...catalog.resources];
const check = process.argv.includes('--check');
const destination = new URL('src/content/documents/', root);

if (!check) {
  await mkdir(destination, { recursive: true });
}

let failures = 0;
for (const entry of entries) {
  const source = new URL(`../../docs/learning/${entry.file}`, root);
  const target = new URL(entry.file, destination);

  try {
    const content = await readFile(source, 'utf8');
    if (check) {
      if (content !== (await readFile(target, 'utf8'))) {
        console.error(
          `Content differs: ${entry.file}. Run pnpm --filter @calendo/learn content:sync.`,
        );
        failures += 1;
      }
    } else {
      await copyFile(source, target);
    }
  } catch (error) {
    console.error(
      `Cannot ${check ? 'check' : 'copy'} ${entry.file}: ${error.message}`,
    );
    console.error(
      `Source documents must be available at ${fileURLToPath(new URL('../../docs/learning/', root))}. Bundled documents remain usable without that directory.`,
    );
    failures += 1;
  }
}

if (failures > 0) {
  process.exitCode = 1;
} else {
  console.log(
    `${check ? 'Verified' : 'Copied'} ${entries.length} learning documents.`,
  );
}
