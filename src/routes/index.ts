import { Router } from 'express';
import { authRouter } from './auth.route';
import { categoryRouter } from './category.route';
import { orderRouter } from './order.route';
import { productRouter } from './product.route';
import { reviewRouter } from './review.route';
import { userRouter } from './user.route';

export const apiRouter = Router();

apiRouter.use('/auth', authRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/categories', categoryRouter);
apiRouter.use('/products', productRouter);
apiRouter.use('/reviews', reviewRouter);
apiRouter.use('/orders', orderRouter);
