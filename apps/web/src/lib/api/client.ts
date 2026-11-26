import createClient from 'openapi-fetch';

import type { paths } from '@/lib/api/schema';

export function createApiClient(baseUrl = '') {
  return createClient<paths>({ baseUrl, cache: 'no-store' });
}

interface ApiResponse<T = unknown> {
  data?: T;
  error?: unknown;
  response: Response;
}

export class ApiError extends Error {
  readonly code?: string;
  readonly fieldErrors?: Record<string, string[]>;

  constructor(
    readonly status: number,
    error?: unknown,
  ) {
    super(
      error &&
        typeof error === 'object' &&
        'message' in error &&
        typeof error.message === 'string'
        ? error.message
        : 'The service could not complete the request.',
    );
    this.name = 'ApiError';

    if (error && typeof error === 'object') {
      if ('code' in error && typeof error.code === 'string') {
        this.code = error.code;
      }
      if (
        'fieldErrors' in error &&
        error.fieldErrors &&
        typeof error.fieldErrors === 'object'
      ) {
        this.fieldErrors = Object.fromEntries(
          Object.entries(error.fieldErrors).filter(
            ([, messages]) =>
              Array.isArray(messages) &&
              messages.every((message) => typeof message === 'string'),
          ),
        );
      }
    }
  }
}

export function assertApiSuccess({ response, error }: ApiResponse): void {
  if (!response.ok) {
    throw new ApiError(response.status, error);
  }
}

export function readApiData<T>(result: ApiResponse<T>): T {
  assertApiSuccess(result);
  if (result.data === undefined) {
    throw new Error('The service returned no data.');
  }
  return result.data;
}
