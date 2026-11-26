import nextVitals from 'eslint-config-next/core-web-vitals';

import { baseConfig } from '@calendo/eslint-config/base';

export const nextjsConfig = [...baseConfig, ...nextVitals];
