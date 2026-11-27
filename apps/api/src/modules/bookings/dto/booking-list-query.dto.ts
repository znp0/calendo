import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';

import { PaginationQueryDto } from '@/common/http/pagination.dto';

const scopes = ['MINE', 'ALL'] as const;
const views = ['ALL', 'UPCOMING', 'PAST', 'CANCELLED'] as const;

export class BookingListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    enum: scopes,
    default: 'MINE',
    description: 'ALL requires an administrator session.',
  })
  @IsIn(scopes)
  scope: (typeof scopes)[number] = 'MINE';

  @ApiPropertyOptional({
    enum: views,
    default: 'ALL',
    description:
      'UPCOMING and PAST include confirmed bookings. A booking moves to PAST when it starts.',
  })
  @IsIn(views)
  view: (typeof views)[number] = 'ALL';

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  roomId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Filter within the selected scope.',
  })
  @IsOptional()
  @IsUUID()
  organizerId?: string;
}
