import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApiErrorDto {
  @ApiProperty({ example: 'VALIDATION_ERROR' })
  code!: string;

  @ApiProperty({ example: 'Request validation failed.' })
  message!: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: { type: 'array', items: { type: 'string' } },
    example: {
      details: ['details must be one of the following values: true, false'],
    },
  })
  fieldErrors?: Record<string, string[]>;

  @ApiProperty({ example: '60dcabde-3071-450b-8ab4-1c009a0e4b74' })
  requestId!: string;
}
