import { Reflector } from '@nestjs/core';

import type { UserRole } from '@/generated/prisma/enums';

export const Public = Reflector.createDecorator<boolean>({
  transform: () => true,
});

export const Roles = Reflector.createDecorator<readonly UserRole[]>();
