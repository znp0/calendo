import type { Request } from 'express';

import type { UserRole } from '../../generated/prisma/enums.js';

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  session: Request['session'] & { userId: string; sessionVersion: number };
  user: AuthenticatedUser;
}
