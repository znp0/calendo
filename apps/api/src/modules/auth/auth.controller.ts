import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';

import { ApiErrorDto } from '@/common/http/api-error.dto';
import { Public } from '@/modules/auth/auth.decorators';
import { AuthService } from '@/modules/auth/auth.service';
import type { AuthenticatedRequest } from '@/modules/auth/authenticated-request';
import { AuthenticatedUserDto } from '@/modules/auth/dto/authenticated-user.dto';
import { ChangePasswordDto } from '@/modules/auth/dto/change-password.dto';
import { CsrfTokenDto } from '@/modules/auth/dto/csrf-token.dto';
import { LoginResponseDto } from '@/modules/auth/dto/login-response.dto';
import { LoginDto } from '@/modules/auth/dto/login.dto';
import {
  sessionCookieName,
  SessionService,
} from '@/modules/auth/session.service';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
  ) {}

  @Public()
  @Get('csrf')
  @ApiOperation({ summary: 'Get a CSRF token for this session' })
  @ApiOkResponse({
    type: CsrfTokenDto,
    headers: {
      'Set-Cookie': {
        description: 'Session cookie sent when starting a session.',
        schema: { type: 'string' },
      },
    },
  })
  @ApiServiceUnavailableResponse({ type: ApiErrorDto })
  async getCsrfToken(@Req() request: Request): Promise<CsrfTokenDto> {
    return { csrfToken: await this.sessions.getCsrfToken(request.session) };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sign in and rotate the session cookie and CSRF token',
  })
  @ApiSecurity({ session: [], csrf: [] })
  @ApiOkResponse({
    type: LoginResponseDto,
    headers: {
      'Set-Cookie': {
        description: 'New authenticated session cookie.',
        schema: { type: 'string' },
      },
    },
  })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiTooManyRequestsResponse({ type: ApiErrorDto })
  @ApiServiceUnavailableResponse({ type: ApiErrorDto })
  async login(
    @Req() request: Request,
    @Body() credentials: LoginDto,
  ): Promise<LoginResponseDto> {
    const { user, sessionVersion } = await this.auth.authenticate(credentials);
    const csrfToken = await this.sessions.startAuthenticatedSession(
      request,
      user.id,
      sessionVersion,
    );

    return { user, csrfToken };
  }

  @Get('me')
  @ApiOperation({ summary: 'Get the signed-in user' })
  @ApiSecurity('session')
  @ApiOkResponse({ type: AuthenticatedUserDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  getCurrentUser(@Req() request: AuthenticatedRequest): AuthenticatedUserDto {
    return request.user;
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Sign out of this session' })
  @ApiSecurity({ session: [], csrf: [] })
  @ApiNoContentResponse({
    description: 'Session destroyed and cookie cleared.',
  })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiServiceUnavailableResponse({ type: ApiErrorDto })
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.sessions.destroy(request.session);
    response.clearCookie(sessionCookieName);
  }

  @Patch('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Change the password and sign out all sessions' })
  @ApiSecurity({ session: [], csrf: [] })
  @ApiNoContentResponse({
    description: 'Password changed and all sessions revoked.',
  })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  async changePassword(
    @Req() request: AuthenticatedRequest,
    @Body() passwords: ChangePasswordDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.changePassword(
      request.user.id,
      request.session.sessionVersion,
      passwords,
    );
    response.clearCookie(sessionCookieName);
  }
}
