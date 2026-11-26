import { ApiProperty } from '@nestjs/swagger';

import { AuthenticatedUserDto } from '@/modules/auth/dto/authenticated-user.dto';
import { CsrfTokenDto } from '@/modules/auth/dto/csrf-token.dto';

export class LoginResponseDto extends CsrfTokenDto {
  @ApiProperty({ type: AuthenticatedUserDto })
  user!: AuthenticatedUserDto;
}
