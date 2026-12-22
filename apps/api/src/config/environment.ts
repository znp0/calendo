import { registerAs } from '@nestjs/config';

export interface Environment {
  nodeEnv: 'development' | 'test' | 'production';
  host: string;
  port: number;
  databaseUrl: string;
  sessionSecret: string;
  trustProxy: boolean;
  swaggerEnabled: boolean;
  sso: {
    issuer: string;
    clientId: string;
    clientSecret: string;
    callbackUrl: string;
  } | null;
}

export const environmentConfig = registerAs('environment', () =>
  validateEnvironment(process.env),
);

export function validateEnvironment(values: NodeJS.ProcessEnv): Environment {
  const nodeEnv = values.NODE_ENV ?? 'development';

  if (
    nodeEnv !== 'development' &&
    nodeEnv !== 'test' &&
    nodeEnv !== 'production'
  ) {
    throw new Error('NODE_ENV must be development, test, or production.');
  }

  const portValue = values.PORT ?? '3001';
  const port = Number(portValue);

  if (
    !/^\d+$/.test(portValue) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const host = values.HOST ?? '127.0.0.1';

  if (!host.trim()) {
    throw new Error('HOST must not be empty.');
  }

  const databaseUrl = values.DATABASE_URL ?? '';

  try {
    const parsed = new URL(databaseUrl);

    if (
      !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
      !parsed.hostname ||
      parsed.pathname.length < 2
    ) {
      throw new Error();
    }
  } catch {
    throw new Error(
      'DATABASE_URL must be a PostgreSQL connection URL with a database name.',
    );
  }

  const sessionSecret = values.SESSION_SECRET ?? '';

  if (
    sessionSecret.trim() !== sessionSecret ||
    Buffer.byteLength(sessionSecret) < 32
  ) {
    throw new Error(
      'SESSION_SECRET must be at least 32 bytes without leading or trailing whitespace.',
    );
  }

  const trustProxy = values.TRUST_PROXY ?? 'false';

  if (trustProxy !== 'true' && trustProxy !== 'false') {
    throw new Error('TRUST_PROXY must be true or false.');
  }

  const swaggerValue = values.SWAGGER_ENABLED;

  if (
    swaggerValue !== undefined &&
    swaggerValue !== 'true' &&
    swaggerValue !== 'false'
  ) {
    throw new Error('SWAGGER_ENABLED must be true or false.');
  }

  const ssoEnabled = values.SSO_ENABLED ?? 'false';
  if (ssoEnabled !== 'true' && ssoEnabled !== 'false') {
    throw new Error('SSO_ENABLED must be true or false.');
  }

  let sso: Environment['sso'] = null;
  if (ssoEnabled === 'true') {
    const issuer = values.SSO_ISSUER ?? '';
    const callbackUrl = values.SSO_CALLBACK_URL ?? '';
    for (const [name, value] of [
      ['SSO_ISSUER', issuer],
      ['SSO_CALLBACK_URL', callbackUrl],
    ] as const) {
      try {
        const url = new URL(value);
        const localHttp =
          nodeEnv !== 'production' &&
          url.protocol === 'http:' &&
          ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        if (
          (url.protocol !== 'https:' && !localHttp) ||
          url.username ||
          url.password ||
          url.search ||
          url.hash ||
          url.href !== value
        ) {
          throw new Error();
        }
        if (
          name === 'SSO_CALLBACK_URL' &&
          url.pathname !== '/api/v1/auth/sso/callback'
        ) {
          throw new Error();
        }
      } catch {
        throw new Error(
          `${name} must be an absolute HTTPS URL (loopback HTTP is allowed outside production), without credentials, query, or fragment; the callback path must be /api/v1/auth/sso/callback.`,
        );
      }
    }
    const clientId = values.SSO_CLIENT_ID ?? '';
    const clientSecret = values.SSO_CLIENT_SECRET ?? '';
    if (
      !clientId.trim() ||
      clientId.trim() !== clientId ||
      !clientSecret.trim() ||
      clientSecret.trim() !== clientSecret
    ) {
      throw new Error(
        'SSO_CLIENT_ID and SSO_CLIENT_SECRET are required without surrounding whitespace when SSO is enabled.',
      );
    }
    sso = { issuer, callbackUrl, clientId, clientSecret };
  }

  return {
    nodeEnv,
    host,
    port,
    databaseUrl,
    sessionSecret,
    sso,
    trustProxy: trustProxy === 'true',
    swaggerEnabled:
      swaggerValue === undefined
        ? nodeEnv !== 'production'
        : swaggerValue === 'true',
  };
}
