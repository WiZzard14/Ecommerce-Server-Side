import { Router } from 'express';
import * as controller from '../controllers/order.controller';
import { authenticate } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { asyncHandler } from '../utils/asyncHandler';
import { idParamSchema } from '../validations/common.validation';
import { createOrderSchema, orderListSchema, updateOrderSchema } from '../validations/order.validation';

export const orderRouter = Router();

orderRouter.use(authenticate);
orderRouter.post('/', validate(createOrderSchema), asyncHandler(controller.create));
orderRouter.get('/', validate(orderListSchema), asyncHandler(controller.getAll));
orderRouter.get('/:id', validate(idParamSchema), asyncHandler(controller.getById));
orderRouter.patch('/:id', validate(updateOrderSchema), asyncHandler(controller.update));
orderRouter.delete('/:id', validate(idParamSchema), asyncHandler(controller.remove));
