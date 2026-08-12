import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl} not found`));
}

function isBodyParserSyntaxError(error: unknown): error is SyntaxError & { status?: number; type?: string } {
  return error instanceof SyntaxError && 'status' in error && (error as { status?: number }).status === 400;
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction) {
  let statusCode = 500;
  let message = 'Internal server error';
  let details: unknown;

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    details = error.details;
  } else if (isBodyParserSyntaxError(error)) {
    statusCode = 400;
    message = 'Malformed JSON request body';
  } else if (error instanceof multer.MulterError) {
    statusCode = 400;
    message = error.code === 'LIMIT_FILE_SIZE' ? 'Image is too large. Maximum upload size is 4 MB.' : error.message;
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      statusCode = 409;
      message = 'A record with this unique value already exists';
      details = error.meta;
    } else if (error.code === 'P2003') {
      statusCode = 409;
      message = 'This operation conflicts with a related record';
      details = error.meta;
    } else if (error.code === 'P2025') {
      statusCode = 404;
      message = 'Requested record was not found';
    }
  } else if (error instanceof Prisma.PrismaClientValidationError) {
    statusCode = 400;
    message = 'Invalid database operation';
  } else if (error instanceof Error) {
    message = env.NODE_ENV === 'production' ? 'Internal server error' : error.message;
  }

  if (statusCode >= 500) console.error(error);

  return res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { errors: details } : {}),
    ...(env.NODE_ENV !== 'production' && error instanceof Error ? { stack: error.stack } : {}),
  });
}
