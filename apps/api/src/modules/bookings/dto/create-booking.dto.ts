import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsISO8601,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  NotContains,
} from 'class-validator';

const timestampWithOffset =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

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
  @IsISO8601({ strict: true })
  @Matches(timestampWithOffset, {
    message: 'startsAt must include an explicit UTC offset or Z.',
  })
  startsAt!: string;

  @ApiProperty({
    format: 'date-time',
    description:
      'End time later than the start time, with an explicit UTC offset or Z.',
  })
  @IsISO8601({ strict: true })
  @Matches(timestampWithOffset, {
    message: 'endsAt must include an explicit UTC offset or Z.',
  })
  endsAt!: string;
}
