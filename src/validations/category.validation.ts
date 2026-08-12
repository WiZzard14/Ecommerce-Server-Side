import { z } from 'zod';
import { paginationFields } from './common.validation';

const status = z.enum(['ACTIVE', 'INACTIVE']);
const body = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  status: status.optional(),
});

export const categoryListSchema = z.object({
  query: z.object({ ...paginationFields, status: status.optional() }),
});
export const createCategorySchema = z.object({ body });
export const updateCategorySchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: body.partial().refine((value) => Object.keys(value).length > 0, 'At least one field is required'),
});
