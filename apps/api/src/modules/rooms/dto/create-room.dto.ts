import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
  NotContains,
  ValidateIf,
} from 'class-validator';

import { POSTGRES_INT_MAX } from '@/common/constants/postgres';

export class CreateRoomDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  @NotContains('\0')
  name!: string;

  @ApiProperty({ description: 'Floor label.', minLength: 1, maxLength: 128 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  @NotContains('\0')
  location!: string;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: POSTGRES_INT_MAX })
  @IsInt()
  @Min(1)
  @Max(POSTGRES_INT_MAX)
  capacity!: number;

  @ApiPropertyOptional({
    type: 'array',
    items: { type: 'string', minLength: 1, maxLength: 128 },
    maxItems: 50,
    description:
      'Amenity labels. An empty array clears all amenities on update.',
  })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) =>
    Array.isArray(value)
      ? value.map((item: unknown) =>
          typeof item === 'string' ? item.trim() : item,
        )
      : value,
  )
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(128, { each: true })
  @NotContains('\0', { each: true })
  amenities?: string[];
}
