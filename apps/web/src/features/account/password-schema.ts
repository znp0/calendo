import { z } from 'zod';

const PASSWORD_LENGTH = { min: 15, max: 128 };
export const PASSWORD_HINT = `Use ${PASSWORD_LENGTH.min} to ${PASSWORD_LENGTH.max} characters.`;

export const newPasswordSchema = z.string().refine((value) => {
  const length = Array.from(value).length;
  return length >= PASSWORD_LENGTH.min && length <= PASSWORD_LENGTH.max;
}, PASSWORD_HINT);
