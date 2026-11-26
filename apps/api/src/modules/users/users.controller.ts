import {
  Body,
  Controller,
  Get,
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
import { Roles } from '@/modules/auth/auth.decorators';
import type { AuthenticatedRequest } from '@/modules/auth/authenticated-request';
import { CreateUserDto } from '@/modules/users/dto/create-user.dto';
import { UpdateUserDto } from '@/modules/users/dto/update-user.dto';
import { UserListQueryDto } from '@/modules/users/dto/user-list-query.dto';
import { UserDto, UserListDto } from '@/modules/users/dto/user.dto';
import { UsersService } from '@/modules/users/users.service';

@ApiTags('users')
@ApiUnauthorizedResponse({ type: ApiErrorDto })
@ApiForbiddenResponse({ type: ApiErrorDto })
@Roles(['ADMIN'])
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'List user accounts as an administrator' })
  @ApiSecurity('session')
  @ApiOkResponse({ type: UserListDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  list(@Query() query: UserListQueryDto): Promise<UserListDto> {
    return this.users.list(query);
  }

  @Post()
  @ApiOperation({
    summary: 'Create an active user account as an administrator',
  })
  @ApiSecurity({ session: [], csrf: [] })
  @ApiCreatedResponse({ type: UserDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiConflictResponse({
    type: ApiErrorDto,
    description: 'EMAIL_IN_USE or USER_WRITE_CONFLICT.',
  })
  create(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateUserDto,
  ): Promise<UserDto> {
    return this.users.create(request.session, body);
  }

  @Patch(':id')
  @ApiOperation({
    summary:
      'Update a user profile, role, or activation status as an administrator',
  })
  @ApiSecurity({ session: [], csrf: [] })
  @ApiParam({ name: 'id', schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: UserDto })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiNotFoundResponse({ type: ApiErrorDto })
  @ApiConflictResponse({
    type: ApiErrorDto,
    description: 'EMAIL_IN_USE, LAST_ACTIVE_ADMIN, or USER_WRITE_CONFLICT.',
  })
  update(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateUserDto,
  ): Promise<UserDto> {
    return this.users.update(request.session, id, body);
  }
}
