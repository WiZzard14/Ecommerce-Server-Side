import type { Request, Response } from 'express';
import {
  createReview,
  getReviewById,
  getReviewByIdForAdmin,
  getReviews,
  getReviewsForAdmin,
  softDeleteReview,
  updateReview,
} from '../services/review/review.service';
import { sendSuccess } from '../utils/apiResponse';
import { getRouteParam } from '../utils/routeParam';

export async function create(req: Request, res: Response) {
  const review = await createReview(req.authUser!.id, req.body);
  return sendSuccess(res, 201, 'Review created successfully', review);
}

export async function getAll(req: Request, res: Response) {
  const result = await getReviews(req.query as Record<string, unknown>);
  return sendSuccess(res, 200, 'Reviews retrieved successfully', result.data, result.meta);
}

export async function getAllAdmin(req: Request, res: Response) {
  const result = await getReviewsForAdmin(req.query as Record<string, unknown>);
  return sendSuccess(res, 200, 'Admin reviews retrieved successfully', result.data, result.meta);
}

export async function getById(req: Request, res: Response) {
  const review = await getReviewById(getRouteParam(req.params.id));
  return sendSuccess(res, 200, 'Review retrieved successfully', review);
}

export async function getByIdAdmin(req: Request, res: Response) {
  const review = await getReviewByIdForAdmin(getRouteParam(req.params.id));
  return sendSuccess(res, 200, 'Admin review retrieved successfully', review);
}

export async function update(req: Request, res: Response) {
  const review = await updateReview(
    getRouteParam(req.params.id),
    { id: req.authUser!.id, role: req.authUser!.role },
    req.body,
  );
  return sendSuccess(res, 200, 'Review updated successfully', review);
}

export async function remove(req: Request, res: Response) {
  const review = await softDeleteReview(getRouteParam(req.params.id), {
    id: req.authUser!.id,
    role: req.authUser!.role,
  });
  return sendSuccess(res, 200, 'Review deleted successfully', review);
}
