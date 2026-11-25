export interface Environment {
  nodeEnv: 'development' | 'test' | 'production';
  host: string;
  port: number;
  databaseUrl: string;
  swaggerEnabled: boolean;
}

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
    swaggerEnabled:
      swaggerValue === undefined
        ? nodeEnv !== 'production'
        : swaggerValue === 'true',
  };
}
