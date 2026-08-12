import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { ApiError } from '../utils/ApiError';

export const validate = (schema: ZodType) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      return next(
        new ApiError(400, 'Validation failed', result.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        }))),
      );
    }

    next();
  };
};
