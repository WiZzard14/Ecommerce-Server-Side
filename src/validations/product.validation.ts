import { z } from 'zod';
import { paginationFields } from './common.validation';

const status = z.enum(['DRAFT', 'ACTIVE', 'INACTIVE', 'OUT_OF_STOCK']);
const body = z.object({
  name: z.string().trim().min(2).max(180),
  slug: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().min(10).max(10000),
  price: z.number().nonnegative().max(9999999999.99),
  stock: z.number().int().nonnegative(),
  imageUrl: z.string().url().max(1000).refine((value) => /^https?:\/\//i.test(value), 'Image URL must use http or https').nullable().optional(),
  status: status.optional(),
  categoryId: z.string().uuid(),
});

export const productListSchema = z.object({
  query: z.object({
    ...paginationFields,
    categoryId: z.string().uuid().optional(),
    status: status.optional(),
    minPrice: z.coerce.number().nonnegative().optional(),
    maxPrice: z.coerce.number().nonnegative().optional(),
  }),
});
export const createProductSchema = z.object({ body });
export const updateProductSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: body.partial().refine((value) => Object.keys(value).length > 0, 'At least one field is required'),
});
