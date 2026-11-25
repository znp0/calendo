import { randomUUID } from 'node:crypto';

import type { NextFunction, Request, Response } from 'express';

export function requestContext(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const incomingId = request.get('X-Request-Id');
  const requestId =
    incomingId && /^[a-zA-Z0-9_-]{1,100}$/.test(incomingId)
      ? incomingId
      : randomUUID();

  response.setHeader('X-Request-Id', requestId);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('X-Frame-Options', 'DENY');
  response.setHeader('Referrer-Policy', 'no-referrer');
  response.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  response.setHeader('X-DNS-Prefetch-Control', 'off');
  response.setHeader('Cache-Control', 'no-store');
  next();
}
