import { ApiProperty } from '@nestjs/swagger';

import { TimestampWithOffset } from '@/common/http/timestamp-with-offset';

export const MAX_ROOM_CALENDAR_DAYS = 31;

export class RoomCalendarQueryDto {
  @ApiProperty({
    format: 'date-time',
    description:
      'Inclusive start of the calendar range, with an explicit UTC offset or Z.',
  })
  @TimestampWithOffset()
  startsAt!: string;

  @ApiProperty({
    format: 'date-time',
    description: `Exclusive end of the calendar range, with an explicit UTC offset or Z. The range can span at most ${MAX_ROOM_CALENDAR_DAYS} days.`,
  })
  @TimestampWithOffset()
  endsAt!: string;
}
