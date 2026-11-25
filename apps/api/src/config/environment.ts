import { registerAs } from '@nestjs/config';

export interface Environment {
  nodeEnv: 'development' | 'test' | 'production';
  host: string;
  port: number;
  databaseUrl: string;
  sessionSecret: string;
  trustProxy: boolean;
  swaggerEnabled: boolean;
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

  return {
    nodeEnv,
    host,
    port,
    databaseUrl,
    sessionSecret,
    trustProxy: trustProxy === 'true',
    swaggerEnabled:
      swaggerValue === undefined
        ? nodeEnv !== 'production'
        : swaggerValue === 'true',
  };
}
