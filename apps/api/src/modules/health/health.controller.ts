import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiServiceUnavailableResponse,
} from '@nestjs/swagger';

import { ApiErrorDto } from '@/common/http/api-error.dto';
import { Public } from '@/modules/auth/auth.decorators';
import { HealthQueryDto } from '@/modules/health/dto/health-query.dto';
import { HealthResponseDto } from '@/modules/health/dto/health-response.dto';
import { HealthService } from '@/modules/health/health.service';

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
