import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import { Prisma } from '@/generated/prisma/client';
import { hashPassword } from '@/modules/auth/password';
import { PrismaService } from '@/modules/prisma/prisma.service';
import type { CreateUserDto } from '@/modules/users/dto/create-user.dto';
import type { UpdateUserDto } from '@/modules/users/dto/update-user.dto';
import type { UserListQueryDto } from '@/modules/users/dto/user-list-query.dto';
import type { UserDto, UserListDto } from '@/modules/users/dto/user.dto';

interface AdminSession {
  userId: string;
  sessionVersion: number;
}

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  list({
    page,
    pageSize,
    role,
    status,
    search,
  }: UserListQueryDto): Promise<UserListDto> {
    const where: Prisma.UserWhereInput = { role, status };
    if (search) {
      // Escape SQL pattern characters so the query matches literal user input.
      const contains = search.replace(/[\\%_]/g, '\\$&');
      where.OR = [
        { name: { contains, mode: 'insensitive' } },
        { email: { contains, mode: 'insensitive' } },
      ];
    }

    return this.prisma.$transaction(
      async (tx) => {
        const total = await tx.user.count({ where });
        const skip = (page - 1) * pageSize;
        const items =
          skip < total
            ? await tx.user.findMany({
                where,
                skip,
                take: pageSize,
                orderBy: [{ name: 'asc' }, { email: 'asc' }],
                select: userSelect,
              })
            : [];

        return { items, page, pageSize, total };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async create(
    session: AdminSession,
    { name, email, password, role }: CreateUserDto,
  ): Promise<UserDto> {
    const passwordHash = await hashPassword(password);

    return this.writeAsAdmin(session, (tx) =>
      tx.user.create({
        data: { name, email, passwordHash, role },
        select: userSelect,
      }),
    );
  }

  update(
    session: AdminSession,
    id: string,
    { name, email, role, status }: UpdateUserDto,
  ): Promise<UserDto> {
    if (
      name === undefined &&
      email === undefined &&
      role === undefined &&
      status === undefined
    ) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Provide at least one field to update.',
      });
    }

    return this.writeAsAdmin(session, async (tx) => {
      const user = await tx.user.findUnique({
        where: { id },
        select: { role: true, status: true },
      });
      if (!user) {
        throw new NotFoundException();
      }

      const statusChanged = status !== undefined && status !== user.status;
      if (
        user.role === 'ADMIN' &&
        user.status === 'ACTIVE' &&
        (role === 'MEMBER' || status === 'INACTIVE')
      ) {
        const otherAdmin = await tx.user.findFirst({
          where: { id: { not: id }, role: 'ADMIN', status: 'ACTIVE' },
          select: { id: true },
        });
        if (!otherAdmin) {
          throw new ConflictException({
            code: 'LAST_ACTIVE_ADMIN',
            message: 'Keep at least one active administrator.',
          });
        }
      }

      return tx.user.update({
        where: { id },
        data: {
          name,
          email,
          role,
          status,
          // Invalidate sessions from the previous account state, including after reactivation.
          sessionVersion: statusChanged ? { increment: 1 } : undefined,
        },
        select: userSelect,
      });
    });
  }

  private async writeAsAdmin<T>(
    { userId, sessionVersion }: AdminSession,
    write: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    const maxAttempts = 3;
    for (let attempt = 1; ; attempt++) {
      try {
        // Serialize admin changes so two updates cannot both remove the remaining active admins.
        return await this.prisma.$transaction(
          async (tx) => {
            const actor = await tx.user.findUnique({
              where: { id: userId, status: 'ACTIVE', sessionVersion },
              select: { role: true },
            });
            if (!actor) {
              throw new UnauthorizedException('Sign in to continue.');
            }
            if (actor.role !== 'ADMIN') {
              throw new ForbiddenException();
            }

            return write(tx);
          },
          { isolationLevel: 'Serializable' },
        );
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError)) {
          throw error;
        }
        if (error.code === 'P2002') {
          throw new ConflictException({
            code: 'EMAIL_IN_USE',
            message: 'The email already belongs to an existing account.',
            fieldErrors: { email: ['Enter a different email address.'] },
          });
        }
        if (error.code !== 'P2034') {
          throw error;
        }
        if (attempt >= maxAttempts) {
          throw new ConflictException({
            code: 'USER_WRITE_CONFLICT',
            message: 'Accounts changed concurrently. Try again.',
          });
        }
      }
    }
  }
}
