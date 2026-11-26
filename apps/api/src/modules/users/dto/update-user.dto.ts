import { ApiPropertyOptional, PartialType, PickType } from '@nestjs/swagger';
import { IsEnum, ValidateIf } from 'class-validator';

import { UserStatus } from '@/generated/prisma/enums';
import { CreateUserDto } from '@/modules/users/dto/create-user.dto';

export class UpdateUserDto extends PartialType(
  PickType(CreateUserDto, ['name', 'email', 'role'] as const),
  { skipNullProperties: false },
) {
  @ApiPropertyOptional({ enum: UserStatus, enumName: 'UserStatus' })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsEnum(UserStatus)
  status?: UserStatus;
}
