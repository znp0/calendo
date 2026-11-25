import nextVitals from 'eslint-config-next/core-web-vitals';

import { baseConfig } from './base.mjs';

export const nextjsConfig = [...baseConfig, ...nextVitals];
