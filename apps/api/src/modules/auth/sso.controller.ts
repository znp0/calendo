import {
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiSecurity,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';

import { ApiErrorDto } from '@/common/http/api-error.dto';
import { Public } from '@/modules/auth/auth.decorators';
import type { AuthenticatedRequest } from '@/modules/auth/authenticated-request';
import {
  SsoAvailabilityDto,
  SsoConnectionDto,
  SsoStartDto,
} from '@/modules/auth/dto/sso.dto';
import { SsoService } from '@/modules/auth/sso.service';

@ApiTags('auth')
@Controller('auth/sso')
export class SsoController {
  constructor(private readonly sso: SsoService) {}

  @Public()
  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Get SSO availability without contacting the identity provider',
  })
  @ApiOkResponse({ type: SsoAvailabilityDto })
  availability(): SsoAvailabilityDto {
    return { enabled: this.sso.enabled };
  }

  @Get('connection')
  @ApiSecurity('session')
  @ApiOperation({ summary: 'Get the current user’s SSO connection status' })
  @ApiOkResponse({ type: SsoConnectionDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  connection(@Req() request: AuthenticatedRequest): Promise<SsoConnectionDto> {
    return this.sso.connection(request.user.id);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiSecurity({ session: [], csrf: [] })
  @ApiOperation({
    summary: 'Start SSO sign-in for a previously connected user',
  })
  @ApiOkResponse({ type: SsoStartDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  @ApiTooManyRequestsResponse({ type: ApiErrorDto })
  @ApiServiceUnavailableResponse({ type: ApiErrorDto })
  login(@Req() request: Request): Promise<SsoStartDto> {
    return this.sso.start(request);
  }

  @Post('connection')
  @HttpCode(200)
  @ApiSecurity({ session: [], csrf: [] })
  @ApiOperation({
    summary: 'Connect an SSO identity to the current Calendo account',
  })
  @ApiOkResponse({ type: SsoStartDto })
  @ApiUnauthorizedResponse({ type: ApiErrorDto })
  @ApiForbiddenResponse({ type: ApiErrorDto })
  @ApiConflictResponse({ type: ApiErrorDto })
  @ApiTooManyRequestsResponse({ type: ApiErrorDto })
  @ApiServiceUnavailableResponse({ type: ApiErrorDto })
  connect(@Req() request: AuthenticatedRequest): Promise<SsoStartDto> {
    return this.sso.start(request, true);
  }

  @Public()
  @Get('callback')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @ApiOperation({
    summary: 'Complete a session-bound SSO login or account connection',
  })
  @ApiResponse({
    status: 302,
    description:
      'Redirect to the application with a safe result notice. Provider tokens are never returned to the browser.',
  })
  async callback(
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    response.redirect(await this.sso.complete(request));
  }
}
