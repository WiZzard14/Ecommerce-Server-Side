import { UserRole } from '@prisma/client';
import { Router } from 'express';
import * as controller from '../controllers/user.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';
import { idParamSchema } from '../validations/common.validation';
import { createUserSchema, updateUserSchema, userListSchema } from '../validations/user.validation';

export const userRouter = Router();

userRouter.use(authenticate, authorizeRoles(UserRole.ADMIN));
userRouter.post('/', validate(createUserSchema), asyncHandler(controller.create));
userRouter.get('/', validate(userListSchema), asyncHandler(controller.getAll));
userRouter.get('/:id', validate(idParamSchema), asyncHandler(controller.getById));
userRouter.patch('/:id', validate(updateUserSchema), asyncHandler(controller.update));
userRouter.delete('/:id', validate(idParamSchema), asyncHandler(controller.remove));
