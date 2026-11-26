import { describe, expect, it } from '@jest/globals';

import { validateEnvironment } from '@/config/environment';

const databaseUrl = 'postgresql://test:test@127.0.0.1:5433/calendo_test';
const validEnvironment = {
  DATABASE_URL: databaseUrl,
  SESSION_SECRET: 'disposable-environment-test-secret',
};

describe('environment validation', () => {
  it('supplies development defaults and disables Swagger by default in production', () => {
    expect(validateEnvironment(validEnvironment)).toMatchObject({
      port: 3001,
      host: '127.0.0.1',
      trustProxy: false,
      swaggerEnabled: true,
    });
    expect(
      validateEnvironment({ ...validEnvironment, NODE_ENV: 'production' })
        .swaggerEnabled,
    ).toBe(false);
    expect(
      validateEnvironment({
        ...validEnvironment,
        NODE_ENV: 'production',
        SWAGGER_ENABLED: 'true',
      }).swaggerEnabled,
    ).toBe(true);
  });

  it.each(['0', '65536', 'NaN', '3001.5', '', '3e3'])(
    'rejects invalid port %s',
    (port) => {
      expect(() =>
        validateEnvironment({ ...validEnvironment, PORT: port }),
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
      expect(() =>
        validateEnvironment({ ...validEnvironment, DATABASE_URL: value }),
      ).toThrow(
        'DATABASE_URL must be a PostgreSQL connection URL with a database name.',
      );
    },
  );

  it('rejects invalid flags, modes, and an empty host', () => {
    expect(() =>
      validateEnvironment({ ...validEnvironment, NODE_ENV: 'staging' }),
    ).toThrow('NODE_ENV');
    expect(() =>
      validateEnvironment({
        ...validEnvironment,
        SWAGGER_ENABLED: 'yes',
      }),
    ).toThrow('SWAGGER_ENABLED');
    expect(() =>
      validateEnvironment({ ...validEnvironment, HOST: '' }),
    ).toThrow('HOST');
  });

  it.each([undefined, '', 'short-secret', ' '.repeat(32)])(
    'rejects missing and invalid session secrets',
    (value) => {
      expect(() =>
        validateEnvironment({ ...validEnvironment, SESSION_SECRET: value }),
      ).toThrow('SESSION_SECRET');
    },
  );

  it('enables proxy trust explicitly and rejects invalid flags', () => {
    expect(
      validateEnvironment({ ...validEnvironment, TRUST_PROXY: 'true' })
        .trustProxy,
    ).toBe(true);
    expect(() =>
      validateEnvironment({ ...validEnvironment, TRUST_PROXY: 'yes' }),
    ).toThrow('TRUST_PROXY');
  });
});
