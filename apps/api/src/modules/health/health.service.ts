import { Injectable } from '@nestjs/common';

import type { HealthResponseDto } from './dto/health-response.dto.js';

@Injectable()
export class HealthService {
  getHealth(includeDetails: boolean): HealthResponseDto {
    return {
      status: 'ok',
      service: 'calendo-api',
      timestamp: new Date().toISOString(),
      ...(includeDetails
        ? { uptimeSeconds: Math.floor(process.uptime()) }
        : {}),
    };
  }
}
