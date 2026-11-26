import { Injectable, ServiceUnavailableException } from '@nestjs/common';

import { PrismaService } from '@/modules/prisma/prisma.service';
import type { HealthResponseDto } from '@/modules/health/dto/health-response.dto';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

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

  async getReadiness(): Promise<HealthResponseDto> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException();
    }

    return this.getHealth(false);
  }
}
