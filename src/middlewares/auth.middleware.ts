import { UserStatus, type UserRole } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

export const authenticate = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication token is required');
  }

  const token = header.slice(7);
  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new ApiError(401, 'Invalid or expired authentication token');
  }

  const user = await prisma.user.findFirst({
    where: {
      id: payload.userId,
      isDeleted: false,
      status: UserStatus.ACTIVE,
    },
    select: { id: true, email: true, role: true },
  });

  if (!user) throw new ApiError(401, 'User account is unavailable');

  req.authUser = user;
  next();
});

export const authorizeRoles = (...roles: UserRole[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.authUser) return next(new ApiError(401, 'Authentication required'));
    if (!roles.includes(req.authUser.role)) return next(new ApiError(403, 'Insufficient permissions'));
    next();
  };
};
