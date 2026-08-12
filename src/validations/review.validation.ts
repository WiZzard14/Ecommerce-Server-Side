import { z } from 'zod';
import { paginationFields } from './common.validation';

const status = z.enum(['PENDING', 'APPROVED', 'HIDDEN']);
const listFields = {
  ...paginationFields,
  productId: z.string().uuid().optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
};

export const reviewListSchema = z.object({
  query: z.object(listFields),
});

export const adminReviewListSchema = z.object({
  query: z.object({ ...listFields, status: status.optional() }),
});

export const createReviewSchema = z.object({
  body: z.object({
    productId: z.string().uuid(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(2000).optional(),
  }),
});

export const updateReviewSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z
    .object({
      rating: z.number().int().min(1).max(5).optional(),
      comment: z.string().trim().max(2000).nullable().optional(),
      status: status.optional(),
    })
    .refine((value) => Object.keys(value).length > 0, 'At least one field is required'),
});
