import type { Response } from 'supertest';

export const testSessionSecret = 'disposable-api-integration-session-secret';

export function getSetCookie(response: Response): string {
  const values: unknown = response.headers['set-cookie'];

  if (!Array.isArray(values) || typeof values[0] !== 'string') {
    throw new Error('Expected a session cookie.');
  }

  return values[0];
}
