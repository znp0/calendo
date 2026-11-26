import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '@/generated/prisma/client';
import { PrismaService } from '@/modules/prisma/prisma.service';
import type { CreateRoomDto } from '@/modules/rooms/dto/create-room.dto';
import type { RoomListQueryDto } from '@/modules/rooms/dto/room-list-query.dto';
import type { RoomDto, RoomListDto } from '@/modules/rooms/dto/room.dto';
import type { UpdateRoomDto } from '@/modules/rooms/dto/update-room.dto';

function escapePattern(input: string): string {
  return input.replace(/[\\%_]/g, '\\$&');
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
