import { z } from 'zod';

const params = z.object({ id: z.string().uuid(), imageId: z.string().uuid() });

export const addProductImageUrlSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z.object({
    url: z.string().url().max(1000).refine((value) => /^https?:\/\//i.test(value), 'Image URL must use http or https'),
    altText: z.string().trim().max(180).nullable().optional(),
    isPrimary: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
  }),
});

export const updateProductImageSchema = z.object({
  params,
  body: z.object({
    altText: z.string().trim().max(180).nullable().optional(),
    isPrimary: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
  }).refine((value) => Object.keys(value).length > 0, 'At least one field is required'),
});

export const deleteProductImageSchema = z.object({ params });
