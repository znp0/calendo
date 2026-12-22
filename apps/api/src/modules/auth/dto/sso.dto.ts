import { ApiProperty } from '@nestjs/swagger';

export class SsoAvailabilityDto {
  @ApiProperty()
  enabled!: boolean;
}

export class SsoConnectionDto {
  @ApiProperty()
  connected!: boolean;
}

export class SsoStartDto {
  @ApiProperty({ format: 'uri' })
  authorizationUrl!: string;
}
