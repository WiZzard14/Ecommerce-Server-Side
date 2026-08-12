import type { Request, Response } from 'express';
import {
  createProduct,
  getProductById,
  getProducts,
  softDeleteProduct,
  updateProduct,
} from '../services/product/product.service';
import { sendSuccess } from '../utils/apiResponse';
import { getRouteParam } from '../utils/routeParam';

export async function create(req: Request, res: Response) {
  const product = await createProduct(req.body);
  return sendSuccess(res, 201, 'Product created successfully', product);
}

export async function getAll(req: Request, res: Response) {
  const result = await getProducts(req.query as Record<string, unknown>);
  return sendSuccess(res, 200, 'Products retrieved successfully', result.data, result.meta);
}

export async function getById(req: Request, res: Response) {
  const product = await getProductById(getRouteParam(req.params.id));
  return sendSuccess(res, 200, 'Product retrieved successfully', product);
}

export async function update(req: Request, res: Response) {
  const product = await updateProduct(getRouteParam(req.params.id), req.body);
  return sendSuccess(res, 200, 'Product updated successfully', product);
}

export async function remove(req: Request, res: Response) {
  const product = await softDeleteProduct(getRouteParam(req.params.id));
  return sendSuccess(res, 200, 'Product deleted successfully', product);
}
