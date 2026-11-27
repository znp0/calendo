import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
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
import { Roles } from '@/modules/auth/auth.decorators';
import { CreateRoomDto } from '@/modules/rooms/dto/create-room.dto';
import { RoomCalendarQueryDto } from '@/modules/rooms/dto/room-calendar-query.dto';
import {
  CalendarDto,
  RoomCalendarDto,
} from '@/modules/rooms/dto/room-calendar.dto';
import { RoomListQueryDto } from '@/modules/rooms/dto/room-list-query.dto';
import { RoomDto, RoomListDto } from '@/modules/rooms/dto/room.dto';
import { UpdateRoomDto } from '@/modules/rooms/dto/update-room.dto';
import { RoomsService } from '@/modules/rooms/rooms.service';

@ApiTags('rooms')
@ApiUnauthorizedResponse({ type: ApiErrorDto })
@ApiBadRequestResponse({ type: ApiErrorDto })
@Controller('rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  @Get()
  @ApiOperation({ summary: 'List rooms with discovery filters' })
  @ApiSecurity('session')
  @ApiOkResponse({ type: RoomListDto })
  list(@Query() query: RoomListQueryDto): Promise<RoomListDto> {
    return this.rooms.list(query);
  }

  @Get('calendar')
  @ApiOperation({
    summary: 'List confirmed bookings across rooms in a calendar range',
  })
  @ApiSecurity('session')
  @ApiOkResponse({ type: CalendarDto })
  calendarAcrossRooms(
    @Query() query: RoomCalendarQueryDto,
  ): Promise<CalendarDto> {
    return this.rooms.calendarAcrossRooms(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get room details, including inactive rooms' })
  @ApiSecurity('session')
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: RoomDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  get(@Param('id', ParseUUIDPipe) id: string): Promise<RoomDto> {
    return this.rooms.get(id);
  }

  @Get(':id/calendar')
  @ApiOperation({
    summary: 'List confirmed bookings overlapping a room calendar range',
  })
  @ApiSecurity('session')
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: RoomCalendarDto })
  @ApiNotFoundResponse({ type: ApiErrorDto, description: 'Room not found.' })
  calendar(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RoomCalendarQueryDto,
  ): Promise<RoomCalendarDto> {
    return this.rooms.calendar(id, query);
  }

  @Post()
  @Roles(['ADMIN'])
  @ApiOperation({ summary: 'Create an active room as an administrator' })
  @ApiSecurity({ session: [], csrf: [] })
  @ApiCreatedResponse({ type: RoomDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  create(@Body() body: CreateRoomDto): Promise<RoomDto> {
    return this.rooms.create(body);
  }

  @Patch(':id')
  @Roles(['ADMIN'])
  @ApiOperation({
    summary:
      'Update a room or change its activation status as an administrator',
    description: 'Deactivation preserves existing reservations.',
  })
  @ApiSecurity({ session: [], csrf: [] })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: RoomDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateRoomDto,
  ): Promise<RoomDto> {
    return this.rooms.update(id, body);
  }
}
