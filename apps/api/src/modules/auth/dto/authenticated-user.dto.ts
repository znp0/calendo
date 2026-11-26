import { ApiProperty } from '@nestjs/swagger';

import { UserRole } from '../../../generated/prisma/enums.js';
import type { AuthenticatedUser } from '../authenticated-request.js';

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
