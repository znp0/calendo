export function getTestDatabaseUrl(values: NodeJS.ProcessEnv): string {
  const connectionString = values.TEST_DATABASE_URL;

  try {
    const parsed = new URL(connectionString ?? '');
    const databaseName = decodeURIComponent(parsed.pathname.slice(1));

    if (
      !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
      !/^calendo_test(?:_[a-z0-9_]+)?$/.test(databaseName)
    ) {
      throw new Error();
    }

    return parsed.toString();
  } catch {
    throw new Error(
      'TEST_DATABASE_URL must point to an isolated PostgreSQL database named calendo_test or calendo_test_<suffix>.',
    );
  }
}
