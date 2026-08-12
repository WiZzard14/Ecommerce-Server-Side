import { z } from 'zod';

export const idParamSchema = z.object({
  params: z.object({ id: z.string().uuid('Invalid resource id') }),
});

export const paginationFields = {
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().max(200).optional(),
};

export const strongPassword = z
  .string()
  .min(8)
  .max(72)
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number');
