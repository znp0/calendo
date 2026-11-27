import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '@/generated/prisma/client';
import {
  bookingRoomAndOrganizerInclude,
  confirmedBookingsDuringWindowWhere,
} from '@/modules/bookings/booking-queries';
import { parseBookingTimeRange } from '@/modules/bookings/booking-time-range';
import { PrismaService } from '@/modules/prisma/prisma.service';
import type { CreateRoomDto } from '@/modules/rooms/dto/create-room.dto';
import { MAX_ROOM_CALENDAR_DAYS } from '@/modules/rooms/dto/room-calendar-query.dto';
import type { RoomCalendarQueryDto } from '@/modules/rooms/dto/room-calendar-query.dto';
import type {
  CalendarDto,
  RoomCalendarDto,
} from '@/modules/rooms/dto/room-calendar.dto';
import type { RoomListQueryDto } from '@/modules/rooms/dto/room-list-query.dto';
import type { RoomDto, RoomListDto } from '@/modules/rooms/dto/room.dto';
import type { UpdateRoomDto } from '@/modules/rooms/dto/update-room.dto';

function escapePattern(input: string): string {
  return input.replace(/[\\%_]/g, '\\$&');
}

function parseCalendarRange({ startsAt, endsAt }: RoomCalendarQueryDto) {
  const range = parseBookingTimeRange(startsAt, endsAt);
  if (
    range.end.getTime() - range.start.getTime() >
    MAX_ROOM_CALENDAR_DAYS * 86_400_000
  ) {
    throw new BadRequestException({
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed.',
      fieldErrors: {
        endsAt: [
          `The calendar range must span at most ${MAX_ROOM_CALENDAR_DAYS} days.`,
        ],
      },
    });
  }
  return range;
}

@Injectable()
export class RoomsService {
  constructor(private readonly prisma: PrismaService) {}

  list({
    page,
    pageSize,
    name,
    location,
    minCapacity,
    amenities,
    status,
    startsAt,
    endsAt,
  }: RoomListQueryDto): Promise<RoomListDto> {
    const where: Prisma.RoomWhereInput = {
      status: status === 'ALL' ? undefined : status,
      name: name
        ? { contains: escapePattern(name), mode: 'insensitive' }
        : undefined,
      location: location
        ? { equals: escapePattern(location), mode: 'insensitive' }
        : undefined,
      capacity: minCapacity === undefined ? undefined : { gte: minCapacity },
      amenities: amenities?.length ? { hasEvery: amenities } : undefined,
    };
    if (startsAt !== undefined && endsAt !== undefined) {
      const range = parseBookingTimeRange(startsAt, endsAt);
      where.AND = { status: 'ACTIVE' };
      where.bookings = { none: confirmedBookingsDuringWindowWhere(range) };
    }

    return this.prisma.$transaction(
      async (tx) => {
        const total = await tx.room.count({ where });
        const skip = (page - 1) * pageSize;
        const items =
          skip < total
            ? await tx.room.findMany({
                where,
                skip,
                take: pageSize,
                orderBy: [{ name: 'asc' }, { id: 'asc' }],
              })
            : [];

        return { items, page, pageSize, total };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async get(id: string): Promise<RoomDto> {
    const room = await this.prisma.room.findUnique({ where: { id } });
    if (!room) {
      throw new NotFoundException();
    }

    return room;
  }

  async calendarAcrossRooms(query: RoomCalendarQueryDto): Promise<CalendarDto> {
    const range = parseCalendarRange(query);
    const items = await this.prisma.booking.findMany({
      where: confirmedBookingsDuringWindowWhere(range),
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      include: bookingRoomAndOrganizerInclude,
    });

    return { startsAt: range.start, endsAt: range.end, items };
  }

  calendar(id: string, query: RoomCalendarQueryDto): Promise<RoomCalendarDto> {
    const range = parseCalendarRange(query);

    return this.prisma.$transaction(
      async (tx) => {
        const room = await tx.room.findUnique({
          where: { id },
          select: {
            id: true,
            bookings: {
              where: confirmedBookingsDuringWindowWhere(range),
              orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
              include: bookingRoomAndOrganizerInclude,
            },
          },
        });
        if (!room) {
          throw new NotFoundException();
        }

        return {
          roomId: room.id,
          startsAt: range.start,
          endsAt: range.end,
          items: room.bookings,
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  create({
    name,
    location,
    capacity,
    amenities,
  }: CreateRoomDto): Promise<RoomDto> {
    return this.prisma.room.create({
      data: { name, location, capacity, amenities },
    });
  }

  async update(
    id: string,
    { name, location, capacity, amenities, status }: UpdateRoomDto,
  ): Promise<RoomDto> {
    const data = { name, location, capacity, amenities, status };
    if (Object.values(data).every((value) => value === undefined)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Provide at least one field to update.',
      });
    }

    try {
      return await this.prisma.room.update({ where: { id }, data });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException();
      }
      throw error;
    }
  }
}
