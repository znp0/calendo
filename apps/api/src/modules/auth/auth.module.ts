import {
  HttpException,
  HttpStatus,
  Module,
  RequestMethod,
} from '@nestjs/common';
import type { MiddlewareConsumer, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { rateLimit } from 'express-rate-limit';

import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { CsrfGuard } from './csrf.guard.js';
import { RolesGuard } from './roles.guard.js';
import { SessionAuthGuard } from './session-auth.guard.js';
import { SessionService } from './session.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    SessionService,
    { provide: APP_GUARD, useClass: SessionAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    CsrfGuard,
    { provide: APP_GUARD, useExisting: CsrfGuard },
  ],
})
export class AuthModule implements NestModule {
  constructor(private readonly sessions: SessionService) {}

  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(
        rateLimit({
          windowMs: 60_000,
          limit: 10,
          standardHeaders: 'draft-8',
          legacyHeaders: false,
          handler: (_request, _response, next) =>
            next(
              new HttpException(
                'Too many sign-in attempts. Try again later.',
                HttpStatus.TOO_MANY_REQUESTS,
              ),
            ),
        }),
      )
      .forRoutes({ path: 'auth/login', method: RequestMethod.POST });

    consumer
      .apply(this.sessions.middleware)
      .exclude('health', 'health/ready')
      .forRoutes({ path: '{*path}', method: RequestMethod.ALL });
  }
}
