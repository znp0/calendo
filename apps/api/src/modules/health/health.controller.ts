import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';

import { ApiErrorDto } from '../../common/http/api-error.dto.js';
import { Public } from '../auth/auth.decorators.js';
import { HealthQueryDto } from './dto/health-query.dto.js';
import { HealthResponseDto } from './dto/health-response.dto.js';
import { HealthService } from './health.service.js';

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({
    summary: 'Check API liveness',
    description: 'Confirms that HTTP requests can be served.',
  })
  @ApiOkResponse({
    type: HealthResponseDto,
    headers: {
      'X-Request-Id': {
        description: 'Request correlation identifier.',
        schema: { type: 'string' },
      },
    },
  })
  @ApiBadRequestResponse({ type: ApiErrorDto })
  getHealth(@Query() query: HealthQueryDto): HealthResponseDto {
    return this.healthService.getHealth(query.details === 'true');
  }

  @Get('ready')
  @ApiOperation({ summary: 'Check API and database readiness' })
  @ApiOkResponse({ type: HealthResponseDto })
  @ApiServiceUnavailableResponse({ type: ApiErrorDto })
  getReadiness(): Promise<HealthResponseDto> {
    return this.healthService.getReadiness();
  }
}
