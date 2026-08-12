import { UserRole } from '@prisma/client';
import { Router } from 'express';
import * as controller from '../controllers/product.controller';
import * as imageController from '../controllers/product-image.controller';
import { authenticate, authorizeRoles } from '../middlewares/auth.middleware';
import { productImageUpload } from '../middlewares/product-image.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';
import { idParamSchema } from '../validations/common.validation';
import { createProductSchema, productListSchema, updateProductSchema } from '../validations/product.validation';
import { addProductImageUrlSchema, deleteProductImageSchema, updateProductImageSchema } from '../validations/product-image.validation';

export const productRouter = Router();

productRouter.get('/', validate(productListSchema), asyncHandler(controller.getAll));
productRouter.get('/:id', validate(idParamSchema), asyncHandler(controller.getById));
productRouter.post('/', authenticate, authorizeRoles(UserRole.ADMIN), validate(createProductSchema), asyncHandler(controller.create));
productRouter.patch('/:id', authenticate, authorizeRoles(UserRole.ADMIN), validate(updateProductSchema), asyncHandler(controller.update));
productRouter.delete('/:id', authenticate, authorizeRoles(UserRole.ADMIN), validate(idParamSchema), asyncHandler(controller.remove));
productRouter.post('/:id/images/upload', authenticate, authorizeRoles(UserRole.ADMIN), validate(idParamSchema), productImageUpload, asyncHandler(imageController.upload));
productRouter.post('/:id/images/url', authenticate, authorizeRoles(UserRole.ADMIN), validate(addProductImageUrlSchema), asyncHandler(imageController.addUrl));
productRouter.patch('/:id/images/:imageId', authenticate, authorizeRoles(UserRole.ADMIN), validate(updateProductImageSchema), asyncHandler(imageController.update));
productRouter.delete('/:id/images/:imageId', authenticate, authorizeRoles(UserRole.ADMIN), validate(deleteProductImageSchema), asyncHandler(imageController.remove));
