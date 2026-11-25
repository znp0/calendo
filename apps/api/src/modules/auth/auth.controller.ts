import { Controller, Get, Req } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';

import { ApiErrorDto } from '../../common/http/api-error.dto.js';
import { Public } from './auth.decorators.js';
import { CsrfTokenDto } from './dto/csrf-token.dto.js';
import { SessionService } from './session.service.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly sessions: SessionService) {}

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
}
