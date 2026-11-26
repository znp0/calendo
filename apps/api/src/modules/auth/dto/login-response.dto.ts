import { ApiProperty } from '@nestjs/swagger';

import { AuthenticatedUserDto } from './authenticated-user.dto.js';
import { CsrfTokenDto } from './csrf-token.dto.js';

export class LoginResponseDto extends CsrfTokenDto {
  @ApiProperty({ type: AuthenticatedUserDto })
  user!: AuthenticatedUserDto;
}
