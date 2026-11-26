import { ApiProperty } from '@nestjs/swagger';

import { PaginationDto } from '@/common/http/pagination.dto';
import { UserRole, UserStatus } from '@/generated/prisma/enums';

export class UserDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ format: 'email' })
  email!: string;

  @ApiProperty({ enum: UserRole, enumName: 'UserRole' })
  role!: UserRole;

  @ApiProperty({ enum: UserStatus, enumName: 'UserStatus' })
  status!: UserStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

export class UserListDto extends PaginationDto {
  @ApiProperty({ type: [UserDto] })
  items!: UserDto[];
}
