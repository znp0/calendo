import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { OnModuleInit } from '@nestjs/common';
import { verify } from 'argon2';

import { PrismaService } from '@/modules/prisma/prisma.service';
import type { AuthenticatedUser } from '@/modules/auth/authenticated-request';
import type { ChangePasswordDto } from '@/modules/auth/dto/change-password.dto';
import type { LoginDto } from '@/modules/auth/dto/login.dto';
import { hashPassword } from '@/modules/auth/password';

@Injectable()
export class AuthService implements OnModuleInit {
  private dummyPasswordHash!: string;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    // Reuse a single hash so missing accounts undergo the same password verification work.
    this.dummyPasswordHash = await hashPassword('');
  }

  async authenticate({
    email,
    password,
  }: LoginDto): Promise<{ user: AuthenticatedUser; sessionVersion: number }> {
    const account = await this.prisma.user.findUnique({
      where: { email, status: 'ACTIVE' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        passwordHash: true,
        sessionVersion: true,
      },
    });
    const matches = await verify(
      account?.passwordHash ?? this.dummyPasswordHash,
      password,
    );

    if (!account || !matches) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    return {
      user: {
        id: account.id,
        name: account.name,
        email: account.email,
        role: account.role,
      },
      sessionVersion: account.sessionVersion,
    };
  }

  async changePassword(
    userId: string,
    sessionVersion: number,
    { currentPassword, newPassword }: ChangePasswordDto,
  ): Promise<void> {
    const where = { id: userId, status: 'ACTIVE', sessionVersion } as const;
    const account = await this.prisma.user.findUnique({
      where,
      select: { passwordHash: true },
    });

    if (!account) {
      throw new UnauthorizedException('Sign in to continue.');
    }

    if (!(await verify(account.passwordHash, currentPassword))) {
      throw new ForbiddenException({
        code: 'INVALID_CURRENT_PASSWORD',
        message: 'The current password is incorrect.',
      });
    }

    if (currentPassword === newPassword) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        fieldErrors: { newPassword: ['Choose a different password.'] },
      });
    }

    const passwordHash = await hashPassword(newPassword);

    // Match the verified credentials again so competing password changes cannot overwrite each other.
    const result = await this.prisma.user.updateMany({
      where: { ...where, passwordHash: account.passwordHash },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });

    if (result.count === 0) {
      throw new UnauthorizedException('Sign in to continue.');
    }
  }
}
