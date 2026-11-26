import { ApiProperty } from '@nestjs/swagger';

import { PaginationDto } from '@/common/http/pagination.dto';
import { RoomStatus } from '@/generated/prisma/enums';

export class RoomDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ description: 'Floor label.' })
  location!: string;

  @ApiProperty({ type: 'integer', minimum: 1 })
  capacity!: number;

  @ApiProperty({ type: [String] })
  amenities!: string[];

  @ApiProperty({ enum: RoomStatus, enumName: 'RoomStatus' })
  status!: RoomStatus;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

export class RoomListDto extends PaginationDto {
  @ApiProperty({ type: [RoomDto] })
  items!: RoomDto[];
}
