import { ApiProperty } from '@nestjs/swagger';

export class CsrfTokenDto {
  @ApiProperty({
    description: 'Token bound to the current session.',
    minLength: 64,
    maxLength: 64,
  })
  csrfToken!: string;
}
