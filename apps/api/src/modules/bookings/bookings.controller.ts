import { Body, Controller, Post, Req } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ApiErrorDto } from '@/common/http/api-error.dto';
import type { AuthenticatedRequest } from '@/modules/auth/authenticated-request';
import { BookingsService } from '@/modules/bookings/bookings.service';
import { BookingDto } from '@/modules/bookings/dto/booking.dto';
import { CreateBookingDto } from '@/modules/bookings/dto/create-booking.dto';

@ApiTags('bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post()
  @ApiOperation({ summary: 'Reserve a room as the signed-in user' })
  @ApiSecurity({ session: [], csrf: [] })
  @ApiCreatedResponse({ type: BookingDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'Room not found.' })
  @ApiConflictResponse({
    type: ApiErrorDto,
    description:
      'The room is inactive (ROOM_INACTIVE) or already reserved for part of the requested time (BOOKING_CONFLICT).',
  })
  create(
    @Req() { session }: AuthenticatedRequest,
    @Body() body: CreateBookingDto,
  ): Promise<BookingDto> {
    return this.bookings.create(session, body);
  }
}
