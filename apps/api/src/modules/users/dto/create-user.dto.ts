import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  NotContains,
  ValidateIf,
} from 'class-validator';

import { UserRole } from '@/generated/prisma/enums';
import { passwordLength } from '@/modules/auth/password-policy';

export class CreateUserDto {
  @ApiProperty({ minLength: 1, maxLength: 128 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  @NotContains('\0', { message: 'Name must not contain null characters.' })
  name!: string;

  @ApiProperty({ format: 'email', maxLength: 254 })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  @Matches(/^\S+$/u, { message: 'Email must not contain whitespace.' })
  email!: string;

  @ApiProperty({
    format: 'password',
    minLength: passwordLength.min,
    maxLength: passwordLength.max,
    writeOnly: true,
  })
  @IsString()
  @MinLength(passwordLength.min)
  @MaxLength(passwordLength.max)
  password!: string;

  @ApiPropertyOptional({ enum: UserRole, enumName: 'UserRole' })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsEnum(UserRole)
  role?: UserRole;
}
