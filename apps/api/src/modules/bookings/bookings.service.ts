import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import { Prisma } from '@/generated/prisma/client';
import type { RoomStatus } from '@/generated/prisma/enums';
import type { BookingDto } from '@/modules/bookings/dto/booking.dto';
import type { CreateBookingDto } from '@/modules/bookings/dto/create-booking.dto';
import { PrismaService } from '@/modules/prisma/prisma.service';

interface BookingSession {
  userId: string;
  sessionVersion: number;
}

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    { userId, sessionVersion }: BookingSession,
    { title, roomId, startsAt, endsAt }: CreateBookingDto,
  ): Promise<BookingDto> {
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    if (end <= start) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        fieldErrors: { endsAt: ['The end time must be after the start time.'] },
      });
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          // Serialize booking writes for this room with each other and with room deactivation.
          const [room] = await tx.$queryRaw<{ status: RoomStatus }[]>`
            SELECT status FROM ${this.prisma.sqlTable('rooms')}
            WHERE id = ${roomId}::uuid
            FOR NO KEY UPDATE
          `;
          if (!room) {
            throw new NotFoundException();
          }
          if (room.status !== 'ACTIVE') {
            throw new ConflictException({
              code: 'ROOM_INACTIVE',
              message: 'Choose an active room for this booking.',
            });
          }

          // Prevent account changes from invalidating the session between the check and the insert.
          const [organizer] = await tx.$queryRaw<{ id: string }[]>`
            SELECT id FROM ${this.prisma.sqlTable('users')}
            WHERE id = ${userId}::uuid AND status = 'ACTIVE' AND session_version = ${sessionVersion}
            FOR SHARE
          `;
          if (!organizer) {
            throw new UnauthorizedException('Sign in to continue.');
          }
          if (start.getTime() <= Date.now()) {
            throw new BadRequestException({
              code: 'VALIDATION_ERROR',
              message: 'Request validation failed.',
              fieldErrors: {
                startsAt: ['The start time must be in the future.'],
              },
            });
          }

          return tx.booking.create({
            data: {
              title,
              roomId,
              organizerId: organizer.id,
              startsAt: start,
              endsAt: end,
            },
          });
        },
        { isolationLevel: 'ReadCommitted' },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2039'
      ) {
        const adapterError = error.meta?.driverAdapterError;
        const cause: unknown =
          adapterError instanceof Error ? adapterError.cause : undefined;
        if (
          cause &&
          typeof cause === 'object' &&
          'originalCode' in cause &&
          cause.originalCode === '23P01'
        ) {
          throw new ConflictException({
            code: 'BOOKING_CONFLICT',
            message: 'The room is already reserved for part of this time.',
          });
        }
      }
      throw error;
    }
  }
}
