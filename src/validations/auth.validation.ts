import { z } from 'zod';
import { strongPassword } from './common.validation';

export const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(191),
    password: strongPassword,
    phone: z.string().trim().min(6).max(30).optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().trim().email().max(191),
    password: z.string().min(1).max(72),
  }),
});
