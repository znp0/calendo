import { ApiProperty } from '@nestjs/swagger';

import { BookingListItemDto } from '@/modules/bookings/dto/booking-list.dto';

export class CalendarDto {
  @ApiProperty({ type: String, format: 'date-time' })
  startsAt!: Date;

  @ApiProperty({ type: String, format: 'date-time' })
  endsAt!: Date;

  @ApiProperty({ type: [BookingListItemDto] })
  items!: BookingListItemDto[];
}

export class RoomCalendarDto extends CalendarDto {
  @ApiProperty({ format: 'uuid' })
  roomId!: string;
}
