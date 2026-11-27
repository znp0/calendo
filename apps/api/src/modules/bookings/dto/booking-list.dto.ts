import { ApiProperty } from '@nestjs/swagger';

import { PaginationDto } from '@/common/http/pagination.dto';
import { BookingDto } from '@/modules/bookings/dto/booking.dto';

export class BookingOrganizerDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class BookingRoomDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  location!: string;
}

export class BookingListItemDto extends BookingDto {
  @ApiProperty({ type: BookingOrganizerDto })
  organizer!: BookingOrganizerDto;

  @ApiProperty({ type: BookingRoomDto })
  room!: BookingRoomDto;
}

export class BookingListDto extends PaginationDto {
  @ApiProperty({ type: [BookingListItemDto] })
  items!: BookingListItemDto[];
}
