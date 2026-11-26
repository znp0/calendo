import { Injectable } from '@nestjs/common';

import { Prisma } from '@/generated/prisma/client';
import { hashPassword } from '@/modules/auth/password';
import { PrismaService } from '@/modules/prisma/prisma.service';

export interface AdminCredentials {
  name: string;
  email: string;
  password: string;
}

type BootstrapResult = 'created' | 'admin-exists' | 'email-in-use';

@Injectable()
export class AdminBootstrapService {
  constructor(private readonly prisma: PrismaService) {}

  async createFirstAdmin({
    name,
    email,
    password,
  }: AdminCredentials): Promise<BootstrapResult> {
    const passwordHash = await hashPassword(password);
    const maxAttempts = 3;

    // A concurrent bootstrap can win between the lookup and insert, so retry with a fresh snapshot.
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const admin = await tx.user.findFirst({
              where: { role: 'ADMIN' },
              select: { id: true },
            });
            if (admin) {
              return 'admin-exists';
            }

            const account = await tx.user.findUnique({
              where: { email },
              select: { id: true },
            });
            if (account) {
              return 'email-in-use';
            }

            await tx.user.create({
              data: { name, email, passwordHash, role: 'ADMIN' },
              select: { id: true },
            });
            return 'created';
          },
          { isolationLevel: 'Serializable' },
        );
      } catch (error) {
        if (
          attempt >= maxAttempts ||
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          (error.code !== 'P2034' && error.code !== 'P2002')
        ) {
          throw error;
        }
      }
    }
  }
}
