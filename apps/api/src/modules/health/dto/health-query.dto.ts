import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export class HealthQueryDto {
  @ApiPropertyOptional({
    enum: ['true', 'false'],
    description: 'Include process uptime for diagnostics.',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  details?: string;
}
