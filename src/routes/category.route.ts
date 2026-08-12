import { UserRole } from '@prisma/client';
import { Router } from 'express';
import * as controller from '../controllers/category.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';
import { categoryListSchema, createCategorySchema, updateCategorySchema } from '../validations/category.validation';
import { idParamSchema } from '../validations/common.validation';

export const categoryRouter = Router();

categoryRouter.get('/', validate(categoryListSchema), asyncHandler(controller.getAll));
categoryRouter.get('/:id', validate(idParamSchema), asyncHandler(controller.getById));
categoryRouter.post('/', authenticate, authorizeRoles(UserRole.ADMIN), validate(createCategorySchema), asyncHandler(controller.create));
categoryRouter.patch('/:id', authenticate, authorizeRoles(UserRole.ADMIN), validate(updateCategorySchema), asyncHandler(controller.update));
categoryRouter.delete('/:id', authenticate, authorizeRoles(UserRole.ADMIN), validate(idParamSchema), asyncHandler(controller.remove));
