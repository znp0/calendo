import {
  HttpException,
  HttpStatus,
  Module,
  RequestMethod,
} from '@nestjs/common';
import type { MiddlewareConsumer, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { rateLimit } from 'express-rate-limit';

import { AuthController } from '@/modules/auth/auth.controller';
import { AuthService } from '@/modules/auth/auth.service';
import { CsrfGuard } from '@/modules/auth/csrf.guard';
import { RolesGuard } from '@/modules/auth/roles.guard';
import { SessionAuthGuard } from '@/modules/auth/session-auth.guard';
import { SessionService } from '@/modules/auth/session.service';
import { OidcClientService } from '@/modules/auth/oidc-client.service';
import { SsoController } from '@/modules/auth/sso.controller';
import { SsoService } from '@/modules/auth/sso.service';

@Module({
  controllers: [AuthController, SsoController],
  providers: [
    AuthService,
    SessionService,
    OidcClientService,
    SsoService,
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
      .forRoutes(
        { path: 'auth/login', method: RequestMethod.POST },
        { path: 'auth/sso/login', method: RequestMethod.POST },
        { path: 'auth/sso/connection', method: RequestMethod.POST },
      );

    consumer
      .apply(this.sessions.middleware)
      .exclude('health', 'health/ready')
      .forRoutes({ path: '{*path}', method: RequestMethod.ALL });
  }
}
