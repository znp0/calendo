import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import { PrismaService } from '@/modules/prisma/prisma.service';
import { Public } from '@/modules/auth/auth.decorators';
import type { AuthenticatedUser } from '@/modules/auth/authenticated-request';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (
      this.reflector.getAllAndOverride(Public, [
        context.getHandler(),
        context.getClass(),
      ])
    ) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>();
    const { userId, sessionVersion } = request.session ?? {};

    if (!userId || sessionVersion === undefined) {
      throw new UnauthorizedException('Sign in to continue.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId, status: 'ACTIVE', sessionVersion },
      select: { id: true, name: true, email: true, role: true },
    });

    if (!user) {
      throw new UnauthorizedException('Sign in to continue.');
    }

    request.user = user;
    return true;
  }
}
