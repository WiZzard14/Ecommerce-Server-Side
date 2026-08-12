import { z } from 'zod';
import { paginationFields } from './common.validation';

const status = z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']);

export const orderListSchema = z.object({
  query: z.object({ ...paginationFields, status: status.optional() }),
});

export const createOrderSchema = z.object({
  body: z.object({
    shippingAddress: z.string().trim().min(10).max(500),
    notes: z.string().trim().max(1000).optional(),
    items: z
      .array(
        z.object({
          productId: z.string().uuid(),
          quantity: z.number().int().positive().max(100),
        }),
      )
      .min(1)
      .max(50),
  }),
});

export const updateOrderSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z
    .object({
      shippingAddress: z.string().trim().min(10).max(500).optional(),
      notes: z.string().trim().max(1000).nullable().optional(),
      status: status.optional(),
    })
    .refine((value) => Object.keys(value).length > 0, 'At least one field is required'),
});
