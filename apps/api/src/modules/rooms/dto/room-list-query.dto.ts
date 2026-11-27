import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  NotContains,
  ValidateIf,
} from 'class-validator';

import { POSTGRES_INT_MAX } from '@/common/constants/postgres';
import { PaginationQueryDto } from '@/common/http/pagination.dto';
import { TimestampWithOffset } from '@/common/http/timestamp-with-offset';
import { RoomStatus } from '@/generated/prisma/enums';

const roomListStatuses = [...Object.values(RoomStatus), 'ALL'] as const;

export class RoomListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Case-insensitive substring of the room name.',
    maxLength: 128,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(128)
  @NotContains('\0')
  name?: string;

  @ApiPropertyOptional({
    description: 'Case-insensitive match for the floor label.',
    maxLength: 128,
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(128)
  @NotContains('\0')
  location?: string;

  @ApiPropertyOptional({
    type: 'integer',
    minimum: 1,
    maximum: POSTGRES_INT_MAX,
  })
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(POSTGRES_INT_MAX)
  minCapacity?: number;

  @ApiPropertyOptional({
    type: 'array',
    items: { type: 'string', minLength: 1, maxLength: 128 },
    maxItems: 50,
    description:
      'Match every requested amenity by its exact label. Repeat the amenities parameter for multiple labels.',
  })
  @Transform(({ value }: { value: unknown }) => {
    const items = typeof value === 'string' ? [value] : value;
    if (Array.isArray(items)) {
      return items.map((item: unknown) =>
        typeof item === 'string' ? item.trim() : item,
      );
    }
    return items;
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(128, { each: true })
  @NotContains('\0', { each: true })
  amenities?: string[];

  @ApiPropertyOptional({ enum: roomListStatuses, default: RoomStatus.ACTIVE })
  @IsIn(roomListStatuses)
  status: (typeof roomListStatuses)[number] = RoomStatus.ACTIVE;

  @ApiPropertyOptional({
    format: 'date-time',
    description:
      'Start of the requested slot. Supply both timestamps to search for active rooms available for the entire slot.',
  })
  @ValidateIf(
    (query: RoomListQueryDto) =>
      query.startsAt !== undefined || query.endsAt !== undefined,
  )
  @TimestampWithOffset()
  startsAt?: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Exclusive end of the requested slot. Required with startsAt.',
  })
  @ValidateIf(
    (query: RoomListQueryDto) =>
      query.startsAt !== undefined || query.endsAt !== undefined,
  )
  @TimestampWithOffset()
  endsAt?: string;
}
