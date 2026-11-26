import type { NextConfig } from 'next';

import { apiProxyOrigin } from './src/lib/api/origin';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${apiProxyOrigin}/api/:path*` },
    ];
  },
};

export default nextConfig;
