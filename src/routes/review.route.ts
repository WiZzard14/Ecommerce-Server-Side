import { UserRole } from '@prisma/client';
import { Router } from 'express';
import * as controller from '../controllers/review.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';
import { idParamSchema } from '../validations/common.validation';
import {
  adminReviewListSchema,
  createReviewSchema,
  reviewListSchema,
  updateReviewSchema,
} from '../validations/review.validation';

export const reviewRouter = Router();

// Admin moderation endpoints must be declared before /:id.
reviewRouter.get(
  '/admin',
  authenticate,
  authorizeRoles(UserRole.ADMIN),
  validate(adminReviewListSchema),
  asyncHandler(controller.getAllAdmin),
);
reviewRouter.get(
  '/admin/:id',
  authenticate,
  authorizeRoles(UserRole.ADMIN),
  validate(idParamSchema),
  asyncHandler(controller.getByIdAdmin),
);

reviewRouter.get('/', validate(reviewListSchema), asyncHandler(controller.getAll));
reviewRouter.get('/:id', validate(idParamSchema), asyncHandler(controller.getById));
reviewRouter.post('/', authenticate, validate(createReviewSchema), asyncHandler(controller.create));
reviewRouter.patch('/:id', authenticate, validate(updateReviewSchema), asyncHandler(controller.update));
reviewRouter.delete('/:id', authenticate, validate(idParamSchema), asyncHandler(controller.remove));
