import { copyFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const destination = fileURLToPath(
  new URL('../public/fonts/licenses/', import.meta.url),
);

await mkdir(destination, { recursive: true });

for (const family of ['be-vietnam-pro', 'noto-sans']) {
  const packageDirectory = dirname(
    require.resolve(`@fontsource/${family}/package.json`),
  );

  await copyFile(
    resolve(packageDirectory, 'LICENSE'),
    resolve(destination, `${family}.txt`),
  );
}
