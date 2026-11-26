const apiOrigin = new URL(
  process.env.API_PROXY_ORIGIN ?? 'http://127.0.0.1:3001',
);

if (
  !['http:', 'https:'].includes(apiOrigin.protocol) ||
  apiOrigin.username ||
  apiOrigin.password ||
  apiOrigin.pathname !== '/' ||
  apiOrigin.search ||
  apiOrigin.hash
) {
  throw new Error(
    'API_PROXY_ORIGIN must be an HTTP(S) origin without credentials, a path, query, or fragment.',
  );
}

export const apiProxyOrigin = apiOrigin.origin;
