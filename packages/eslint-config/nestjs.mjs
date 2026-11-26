import globals from 'globals';

import { baseConfig } from '@calendo/eslint-config/base';

export const nestjsConfig = [
  ...baseConfig,
  { languageOptions: { globals: globals.node } },
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        emitDecoratorMetadata: true,
        experimentalDecorators: true,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      // Constructor injection needs value imports for Nest's runtime metadata.
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
];
