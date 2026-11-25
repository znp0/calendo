import { timingSafeEqual } from 'node:crypto';

import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export const csrfHeader = 'X-CSRF-Token';
const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (safeMethods.has(request.method)) {
      return true;
    }

    const expected = request.session?.csrfToken;
    const supplied = request.get(csrfHeader);

    if (expected && supplied) {
      const expectedBytes = Buffer.from(expected);
      const suppliedBytes = Buffer.from(supplied);

      if (
        expectedBytes.length === suppliedBytes.length &&
        timingSafeEqual(expectedBytes, suppliedBytes)
      ) {
        return true;
      }
    }

    throw new ForbiddenException({
      code: 'INVALID_CSRF_TOKEN',
      message: 'A valid CSRF token is required.',
    });
  }
}
