import { z } from 'zod';
import { paginationFields, strongPassword } from './common.validation';

const role = z.enum(['USER', 'ADMIN']);
const status = z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']);

export const userListSchema = z.object({
  query: z.object({ ...paginationFields, role: role.optional(), status: status.optional() }),
});

export const createUserSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(191),
    password: strongPassword,
    phone: z.string().trim().min(6).max(30).optional(),
    role: role.optional(),
    status: status.optional(),
  }),
});

export const updateUserSchema = z.object({
  params: z.object({ id: z.string().uuid() }),
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      phone: z.string().trim().min(6).max(30).nullable().optional(),
      avatarUrl: z.string().url().max(500).nullable().optional(),
      password: strongPassword.optional(),
      role: role.optional(),
      status: status.optional(),
    })
    .refine((value) => Object.keys(value).length > 0, 'At least one field is required'),
});
