import { nestjsConfig } from '@calendo/eslint-config/nestjs';

export default [
  { ignores: ['src/generated/prisma/**'] },
  ...nestjsConfig,
  {
    files: ['scripts/*.mjs'],
    // Node runs these scripts directly and requires extensions for relative ESM imports.
    rules: { 'no-restricted-imports': 'off' },
  },
];
