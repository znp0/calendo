import path from 'node:path';

import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingRoot: path.resolve(import.meta.dirname, '../..'),
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
