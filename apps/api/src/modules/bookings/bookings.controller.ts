import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ApiErrorDto } from '@/common/http/api-error.dto';
import type { AuthenticatedRequest } from '@/modules/auth/authenticated-request';
import { BookingsService } from '@/modules/bookings/bookings.service';
import { BookingListQueryDto } from '@/modules/bookings/dto/booking-list-query.dto';
import { BookingListDto } from '@/modules/bookings/dto/booking-list.dto';
import { BookingDto } from '@/modules/bookings/dto/booking.dto';
import { CreateBookingDto } from '@/modules/bookings/dto/create-booking.dto';
import { UpdateBookingDto } from '@/modules/bookings/dto/update-booking.dto';

@ApiTags('bookings')
@ApiBadRequestResponse({ type: ApiErrorDto })
@ApiUnauthorizedResponse({ type: ApiErrorDto })
@ApiForbiddenResponse({ type: ApiErrorDto })
@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  @ApiOperation({ summary: 'List personal or organization-wide bookings' })
  @ApiSecurity('session')
  @ApiOkResponse({ type: BookingListDto })
  list(
    @Req() { user }: AuthenticatedRequest,
    @Query() query: BookingListQueryDto,
  ): Promise<BookingListDto> {
    return this.bookings.list(user, query);
  }

  @Post()
  @ApiOperation({ summary: 'Reserve a room as the signed-in user' })
  @ApiSecurity({ session: [], csrf: [] })
  @ApiCreatedResponse({ type: BookingDto })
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

  @Patch(':id')
  @ApiOperation({
    summary: 'Edit an upcoming booking as its organizer or an administrator',
  })
  @ApiSecurity({ session: [], csrf: [] })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: BookingDto })
  @ApiNotFoundResponse({
    type: ApiErrorDto,
    description: 'Booking or room not found.',
  })
  @ApiConflictResponse({
    type: ApiErrorDto,
    description:
      'The booking has started (BOOKING_STARTED) or was cancelled (BOOKING_CANCELLED), or the requested room is inactive (ROOM_INACTIVE) or already reserved (BOOKING_CONFLICT).',
  })
  update(
    @Req() { session }: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateBookingDto,
  ): Promise<BookingDto> {
    return this.bookings.update(session, id, body);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancel an upcoming booking as its organizer or an administrator',
  })
  @ApiSecurity({ session: [], csrf: [] })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: BookingDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'Booking not found.' })
  @ApiConflictResponse({
    type: ApiErrorDto,
    description:
      'The booking has started (BOOKING_STARTED) or was already cancelled (BOOKING_CANCELLED).',
  })
  cancel(
    @Req() { session }: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<BookingDto> {
    return this.bookings.cancel(session, id);
  }
}
