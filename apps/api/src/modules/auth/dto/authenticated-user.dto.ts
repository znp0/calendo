import { ApiProperty } from '@nestjs/swagger';

import { UserRole } from '@/generated/prisma/enums';
import type { AuthenticatedUser } from '@/modules/auth/authenticated-request';

export class AuthenticatedUserDto implements AuthenticatedUser {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ format: 'email' })
  email!: string;

  @ApiProperty({ enum: UserRole, enumName: 'UserRole' })
  role!: UserRole;
}
