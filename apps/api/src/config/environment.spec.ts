import { describe, expect, it } from '@jest/globals';

import { validateEnvironment } from './environment.js';

const databaseUrl = 'postgresql://test:test@127.0.0.1:5433/calendo_test';

describe('environment validation', () => {
  it('supplies development defaults and disables Swagger by default in production', () => {
    expect(validateEnvironment({ DATABASE_URL: databaseUrl })).toMatchObject({
      port: 3001,
      host: '127.0.0.1',
      swaggerEnabled: true,
    });
    expect(
      validateEnvironment({ DATABASE_URL: databaseUrl, NODE_ENV: 'production' })
        .swaggerEnabled,
    ).toBe(false);
    expect(
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        NODE_ENV: 'production',
        SWAGGER_ENABLED: 'true',
      }).swaggerEnabled,
    ).toBe(true);
  });

  it.each(['0', '65536', 'NaN', '3001.5', '', '3e3'])(
    'rejects invalid port %s',
    (port) => {
      expect(() =>
        validateEnvironment({ DATABASE_URL: databaseUrl, PORT: port }),
      ).toThrow('PORT');
    },
  );

  it.each([
    undefined,
    '',
    'not-a-url',
    'https://example.com/database',
    'postgresql://localhost/',
  ])(
    'rejects missing or non-PostgreSQL URLs without echoing credentials',
    (value) => {
      expect(() => validateEnvironment({ DATABASE_URL: value })).toThrow(
        'DATABASE_URL must be a PostgreSQL connection URL with a database name.',
      );
    },
  );

  it('rejects invalid flags, modes, and an empty host', () => {
    expect(() =>
      validateEnvironment({ DATABASE_URL: databaseUrl, NODE_ENV: 'staging' }),
    ).toThrow('NODE_ENV');
    expect(() =>
      validateEnvironment({
        DATABASE_URL: databaseUrl,
        SWAGGER_ENABLED: 'yes',
      }),
    ).toThrow('SWAGGER_ENABLED');
    expect(() =>
      validateEnvironment({ DATABASE_URL: databaseUrl, HOST: '' }),
    ).toThrow('HOST');
  });
});
