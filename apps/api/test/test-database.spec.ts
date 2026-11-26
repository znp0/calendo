import { describe, expect, it } from '@jest/globals';

import { getTestDatabaseUrl } from '@test/support/test-database';

describe('integration database isolation', () => {
  it.each([
    undefined,
    '',
    'postgresql://localhost/calendo',
    'postgresql://localhost/production',
    'https://localhost/calendo_test',
    'postgresql://localhost/calendo_test/other',
  ])('rejects unsafe database target %s', (url) => {
    expect(() => getTestDatabaseUrl({ TEST_DATABASE_URL: url })).toThrow(
      'isolated PostgreSQL',
    );
  });

  it('accepts only explicitly named disposable databases', () => {
    expect(
      getTestDatabaseUrl({
        TEST_DATABASE_URL: 'postgresql://localhost/calendo_test',
      }),
    ).toContain('/calendo_test');
    expect(
      getTestDatabaseUrl({
        TEST_DATABASE_URL: 'postgresql://localhost/calendo_test_ci_1',
      }),
    ).toContain('/calendo_test_ci_1');
  });
});
