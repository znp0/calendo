import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

import { passwordLength } from '@/modules/auth/password-policy';

export class ChangePasswordDto {
  @ApiProperty({
    format: 'password',
    minLength: 1,
    maxLength: passwordLength.max,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(passwordLength.max)
  currentPassword!: string;

  @ApiProperty({
    format: 'password',
    minLength: passwordLength.min,
    maxLength: passwordLength.max,
  })
  @IsString()
  @MinLength(passwordLength.min)
  @MaxLength(passwordLength.max)
  newPassword!: string;
}
