import { nestjsConfig } from '@calendo/eslint-config/nestjs';

export default [{ ignores: ['src/generated/prisma/**'] }, ...nestjsConfig];
