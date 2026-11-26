import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

import { passwordLength } from '@/modules/auth/password-policy';

export class LoginDto {
  @ApiProperty({ format: 'email', maxLength: 254 })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({
    format: 'password',
    minLength: passwordLength.min,
    maxLength: passwordLength.max,
  })
  @IsString()
  @MinLength(passwordLength.min)
  @MaxLength(passwordLength.max)
  password!: string;
}
