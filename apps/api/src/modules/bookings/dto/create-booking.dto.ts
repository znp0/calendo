import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsString,
  IsUUID,
  MaxLength,
  NotContains,
} from 'class-validator';

import { TimestampWithOffset } from '@/common/http/timestamp-with-offset';

export class CreateBookingDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  @NotContains('\0')
  title!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  roomId!: string;

  @ApiProperty({
    format: 'date-time',
    description: 'Future start time with an explicit UTC offset or Z.',
  })
  @TimestampWithOffset()
  startsAt!: string;

  @ApiProperty({
    format: 'date-time',
    description:
      'End time later than the start time, with an explicit UTC offset or Z.',
  })
  @TimestampWithOffset()
  endsAt!: string;
}
