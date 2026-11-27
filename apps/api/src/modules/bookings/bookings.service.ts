import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import { Prisma } from '@/generated/prisma/client';
import type { RoomStatus, UserRole } from '@/generated/prisma/enums';
import { bookingRoomAndOrganizerInclude } from '@/modules/bookings/booking-queries';
import {
  ensureValidRange,
  parseBookingTimeRange,
} from '@/modules/bookings/booking-time-range';
import type { BookingListQueryDto } from '@/modules/bookings/dto/booking-list-query.dto';
import type { BookingListDto } from '@/modules/bookings/dto/booking-list.dto';
import type { BookingDto } from '@/modules/bookings/dto/booking.dto';
import type { CreateBookingDto } from '@/modules/bookings/dto/create-booking.dto';
import type { UpdateBookingDto } from '@/modules/bookings/dto/update-booking.dto';
import { PrismaService } from '@/modules/prisma/prisma.service';

interface BookingSession {
  userId: string;
  sessionVersion: number;
}

interface BookingActor {
  id: string;
  role: UserRole;
}

type BookingSchedule = Pick<
  BookingDto,
  'roomId' | 'organizerId' | 'startsAt' | 'endsAt' | 'status'
>;

function ensureFutureStart(start: Date): void {
  if (start.getTime() <= Date.now()) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
      fieldErrors: { startsAt: ['The start time must be in the future.'] },
    });
  }
}

function ensureActiveRoom(status: RoomStatus): void {
  if (status !== 'ACTIVE') {
    throw new ConflictException({
      code: 'ROOM_INACTIVE',
      message: 'Choose an active room for this booking.',
    });
  }
}

function ensureBookingCanBeChanged(booking: BookingSchedule): void {
  if (booking.status === 'CANCELLED') {
    throw new ConflictException({
      code: 'BOOKING_CANCELLED',
      message: 'This booking has already been cancelled.',
    });
  }
  if (booking.startsAt.getTime() <= Date.now()) {
    throw new ConflictException({
      code: 'BOOKING_STARTED',
      message: 'This booking has already started.',
    });
  }
}

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  list(
    actor: BookingActor,
    { page, pageSize, scope, view, roomId, organizerId }: BookingListQueryDto,
  ): Promise<BookingListDto> {
    const where: Prisma.BookingWhereInput = { roomId, organizerId };
    if (scope === 'MINE') {
      where.AND = { organizerId: actor.id };
    } else if (actor.role !== 'ADMIN') {
      throw new ForbiddenException(
        'Only administrators can list bookings across the organization.',
      );
    }

    if (view === 'UPCOMING') {
      where.status = 'CONFIRMED';
      where.startsAt = { gt: new Date() };
    } else if (view === 'PAST') {
      where.status = 'CONFIRMED';
      where.startsAt = { lte: new Date() };
    } else if (view === 'CANCELLED') {
      where.status = 'CANCELLED';
    }

    return this.prisma.$transaction(
      async (tx) => {
        const total = await tx.booking.count({ where });
        const skip = (page - 1) * pageSize;
        const items =
          skip < total
            ? await tx.booking.findMany({
                where,
                skip,
                take: pageSize,
                orderBy: [
                  { startsAt: view === 'UPCOMING' ? 'asc' : 'desc' },
                  { id: 'asc' },
                ],
                include: bookingRoomAndOrganizerInclude,
              })
            : [];

        return { items, page, pageSize, total };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  create(
    session: BookingSession,
    { title, roomId, startsAt, endsAt }: CreateBookingDto,
  ): Promise<BookingDto> {
    const { start, end } = parseBookingTimeRange(startsAt, endsAt);

    return this.write(session, async (tx, actor) => {
      const room = await this.lockRoom(tx, roomId);
      ensureActiveRoom(room.status);
      ensureFutureStart(start);

      return tx.booking.create({
        data: {
          title,
          roomId: room.id,
          organizerId: actor.id,
          startsAt: start,
          endsAt: end,
        },
      });
    });
  }

  update(
    session: BookingSession,
    id: string,
    { title, roomId, startsAt, endsAt }: UpdateBookingDto,
  ): Promise<BookingDto> {
    if (
      [title, roomId, startsAt, endsAt].every((value) => value === undefined)
    ) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Provide at least one field to update.',
      });
    }

    return this.write(session, async (tx, actor) => {
      const booking = await this.lockBooking(tx, id, actor);
      const room = await this.lockRoom(
        tx,
        roomId ?? booking.roomId,
        booking.roomId,
      );
      ensureBookingCanBeChanged(booking);

      const start =
        startsAt === undefined ? booking.startsAt : new Date(startsAt);
      const end = endsAt === undefined ? booking.endsAt : new Date(endsAt);
      const scheduleChanged =
        room.id !== booking.roomId ||
        start.getTime() !== booking.startsAt.getTime() ||
        end.getTime() !== booking.endsAt.getTime();

      if (scheduleChanged) {
        ensureActiveRoom(room.status);
        ensureValidRange(start, end);
        ensureFutureStart(start);
      }

      return tx.booking.update({
        where: { id },
        data: {
          title,
          roomId: roomId === undefined ? undefined : room.id,
          startsAt: startsAt === undefined ? undefined : start,
          endsAt: endsAt === undefined ? undefined : end,
        },
      });
    });
  }

  cancel(session: BookingSession, id: string): Promise<BookingDto> {
    return this.write(session, async (tx, actor) => {
      const booking = await this.lockBooking(tx, id, actor);
      await this.lockRoom(tx, booking.roomId);
      ensureBookingCanBeChanged(booking);

      return tx.booking.update({
        where: { id },
        data: { status: 'CANCELLED' },
      });
    });
  }

  private async lockBooking(
    tx: Prisma.TransactionClient,
    id: string,
    actor: BookingActor,
  ): Promise<BookingSchedule> {
    const [booking] = await tx.$queryRaw<BookingSchedule[]>`
      SELECT room_id AS "roomId", organizer_id AS "organizerId",
        starts_at AS "startsAt", ends_at AS "endsAt", status
      FROM ${this.prisma.sqlTable('bookings')}
      WHERE id = ${id}::uuid
      FOR NO KEY UPDATE
    `;
    if (!booking) {
      throw new NotFoundException();
    }
    if (booking.organizerId !== actor.id && actor.role !== 'ADMIN') {
      throw new ForbiddenException(
        'Only the organizer or an administrator can change this booking.',
      );
    }

    return booking;
  }

  private async lockRoom(
    tx: Prisma.TransactionClient,
    roomId: string,
    previousRoomId = roomId,
  ): Promise<{ id: string; status: RoomStatus }> {
    const rooms = await tx.$queryRaw<{ id: string; status: RoomStatus }[]>`
      SELECT id, status FROM ${this.prisma.sqlTable('rooms')}
      WHERE id IN (${roomId}::uuid, ${previousRoomId}::uuid)
      ORDER BY id
      FOR NO KEY UPDATE
    `;
    const room = rooms.find(({ id }) => id === roomId.toLowerCase());
    if (!room) {
      throw new NotFoundException();
    }

    return room;
  }

  private async write(
    { userId, sessionVersion }: BookingSession,
    operation: (
      tx: Prisma.TransactionClient,
      actor: BookingActor,
    ) => Promise<BookingDto>,
  ): Promise<BookingDto> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          // Keep the account state and role stable until the booking write commits.
          const [actor] = await tx.$queryRaw<BookingActor[]>`
            SELECT id, role FROM ${this.prisma.sqlTable('users')}
            WHERE id = ${userId}::uuid AND status = 'ACTIVE' AND session_version = ${sessionVersion}
            FOR SHARE
          `;
          if (!actor) {
            throw new UnauthorizedException('Sign in to continue.');
          }

          return operation(tx, actor);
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
