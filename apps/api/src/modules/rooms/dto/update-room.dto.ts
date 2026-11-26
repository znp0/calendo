import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsEnum, ValidateIf } from 'class-validator';

import { RoomStatus } from '@/generated/prisma/enums';
import { CreateRoomDto } from '@/modules/rooms/dto/create-room.dto';

export class UpdateRoomDto extends PartialType(CreateRoomDto, {
  skipNullProperties: false,
}) {
  @ApiPropertyOptional({ enum: RoomStatus, enumName: 'RoomStatus' })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsEnum(RoomStatus)
  status?: RoomStatus;
}
