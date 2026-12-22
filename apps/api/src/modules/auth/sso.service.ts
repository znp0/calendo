import {
  ConflictException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request } from 'express';

import { environmentConfig } from '@/config/environment';
import type { Environment } from '@/config/environment';
import { Prisma } from '@/generated/prisma/client';
import {
  OidcClientService,
  SsoFailure,
} from '@/modules/auth/oidc-client.service';
import { SessionService } from '@/modules/auth/session.service';
import { PrismaService } from '@/modules/prisma/prisma.service';

@Injectable()
export class SsoService {
  constructor(
    @Inject(environmentConfig.KEY) private readonly environment: Environment,
    private readonly oidc: OidcClientService,
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
  ) {}

  get enabled(): boolean {
    return this.environment.sso !== null;
  }

  async connection(userId: string): Promise<{ connected: boolean }> {
    const identity = await this.prisma.ssoIdentity.findUnique({
      where: { userId },
    });
    return {
      connected: Boolean(
        this.environment.sso &&
        identity?.issuer === this.environment.sso.issuer,
      ),
    };
  }

  async start(
    request: Request,
    linking = false,
  ): Promise<{ authorizationUrl: string }> {
    if (!this.enabled) {
      throw new ServiceUnavailableException('SSO is not enabled.');
    }
    if (!linking && request.session.userId) {
      throw new ConflictException('Sign out before starting another sign-in.');
    }
    if (
      linking &&
      (await this.prisma.ssoIdentity.findUnique({
        where: { userId: request.session.userId! },
      }))
    ) {
      throw new ConflictException('An SSO identity is already connected.');
    }

    let authorization;
    try {
      authorization = await this.oidc.authorizationRequest(linking);
    } catch {
      throw new ServiceUnavailableException(
        'SSO is unavailable. Try again later.',
      );
    }
    const { authorizationUrl, ...transaction } = authorization;
    await this.prisma.ssoTransaction.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
    await this.prisma.ssoTransaction.create({
      data: {
        ...transaction,
        sessionId: request.sessionID,
        userId: linking ? request.session.userId : null,
        sessionVersion: linking ? request.session.sessionVersion : null,
        expiresAt: new Date(Date.now() + 10 * 60_000),
      },
    });
    return { authorizationUrl };
  }

  async complete(request: Request): Promise<string> {
    let destination = '/login';
    try {
      if (!this.enabled) {
        throw new SsoFailure('sso-unavailable');
      }
      // Construct from the configured public callback, never from forwarded host headers.
      const callback = new URL(this.oidc.settings.callbackUrl);
      callback.search = new URL(request.originalUrl, 'http://localhost').search;
      const states = callback.searchParams.getAll('state');
      if (states.length !== 1 || !states[0] || states[0].length > 128) {
        throw new SsoFailure('sso-expired');
      }
      const where = {
        state: states[0],
        sessionId: request.sessionID,
        expiresAt: { gt: new Date() },
      };
      const transaction = await this.prisma.ssoTransaction.findFirst({ where });
      if (
        !transaction ||
        (await this.prisma.ssoTransaction.deleteMany({ where })).count !== 1
      ) {
        throw new SsoFailure('sso-expired');
      }
      if (transaction.userId) {
        destination = '/account';
        if (
          request.session.userId !== transaction.userId ||
          request.session.sessionVersion !== transaction.sessionVersion
        ) {
          throw new SsoFailure('sso-expired');
        }
      } else if (request.session.userId) {
        throw new SsoFailure('sso-expired');
      }
      if (callback.searchParams.get('error') === 'access_denied') {
        throw new SsoFailure('sso-cancelled');
      }
      const subject = await this.oidc.subject(callback, transaction);
      const issuer = this.oidc.settings.issuer;
      let user: { id: string; sessionVersion: number };
      if (transaction.userId) {
        user = await this.link(request, issuer, subject);
      } else {
        const identity = await this.prisma.ssoIdentity.findUnique({
          where: { issuer_subject: { issuer, subject } },
          select: {
            user: { select: { id: true, sessionVersion: true, status: true } },
          },
        });
        if (!identity || identity.user.status !== 'ACTIVE') {
          throw new SsoFailure('sso-unconnected');
        }
        user = identity.user;
      }
      await this.sessions.startAuthenticatedSession(
        request,
        user.id,
        user.sessionVersion,
      );
      return transaction.userId ? '/account?notice=sso-connected' : '/';
    } catch (error) {
      const notice =
        error instanceof SsoFailure ? error.notice : 'sso-unavailable';
      return `${destination}?notice=${notice}`;
    }
  }

  private async link(
    request: Request,
    issuer: string,
    subject: string,
  ): Promise<{ id: string; sessionVersion: number }> {
    const { userId, sessionVersion } = request.session;
    if (!userId || sessionVersion === undefined) {
      throw new SsoFailure('sso-expired');
    }
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const user = await tx.user.findUnique({
              where: {
                id: userId,
                status: 'ACTIVE',
                sessionVersion,
              },
              select: { id: true, sessionVersion: true },
            });
            const session = await tx.session.findFirst({
              where: {
                sid: request.sessionID,
                expire: { gt: new Date() },
                sess: { path: ['userId'], equals: userId },
              },
            });
            if (!user || !session) {
              throw new SsoFailure('sso-expired');
            }
            await tx.ssoIdentity.create({
              data: { userId: user.id, issuer, subject },
            });
            return user;
          },
          { isolationLevel: 'Serializable' },
        );
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2034' && attempt < 3) {
            continue;
          }
          if (error.code === 'P2002' || error.code === 'P2034') {
            throw new SsoFailure('sso-conflict');
          }
        }
        throw error;
      }
    }
  }
}
