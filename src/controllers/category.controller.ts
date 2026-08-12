import type { Request, Response } from 'express';
import {
  createCategory,
  getCategories,
  getCategoryById,
  softDeleteCategory,
  updateCategory,
} from '../services/category/category.service';
import { sendSuccess } from '../utils/apiResponse';
import { getRouteParam } from '../utils/routeParam';

export async function create(req: Request, res: Response) {
  const category = await createCategory(req.body);
  return sendSuccess(res, 201, 'Category created successfully', category);
}

export async function getAll(req: Request, res: Response) {
  const result = await getCategories(req.query as Record<string, unknown>);
  return sendSuccess(res, 200, 'Categories retrieved successfully', result.data, result.meta);
}

export async function getById(req: Request, res: Response) {
  const category = await getCategoryById(getRouteParam(req.params.id));
  return sendSuccess(res, 200, 'Category retrieved successfully', category);
}

export async function update(req: Request, res: Response) {
  const category = await updateCategory(getRouteParam(req.params.id), req.body);
  return sendSuccess(res, 200, 'Category updated successfully', category);
}

export async function remove(req: Request, res: Response) {
  const category = await softDeleteCategory(getRouteParam(req.params.id));
  return sendSuccess(res, 200, 'Category deleted successfully', category);
}
