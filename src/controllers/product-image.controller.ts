import type { Request, Response } from 'express';
import {
  addProductImageUrl,
  softDeleteProductImage,
  updateProductImage,
  uploadProductImage,
} from '../services/product/product-image.service';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { getRouteParam } from '../utils/routeParam';

function boolField(value: unknown) {
  if (value === true || value === 'true' || value === '1') return true;
  if (value === false || value === 'false' || value === '0') return false;
  return undefined;
}

export async function upload(req: Request, res: Response) {
  if (!req.file) throw new ApiError(400, 'Image file is required');
  const image = await uploadProductImage(getRouteParam(req.params.id), req.file, {
    altText: typeof req.body.altText === 'string' ? req.body.altText : undefined,
    isPrimary: boolField(req.body.isPrimary),
  });
  return sendSuccess(res, 201, 'Product image uploaded successfully', image);
}

export async function addUrl(req: Request, res: Response) {
  const image = await addProductImageUrl(getRouteParam(req.params.id), req.body.url, req.body);
  return sendSuccess(res, 201, 'Product image added successfully', image);
}

export async function update(req: Request, res: Response) {
  const image = await updateProductImage(getRouteParam(req.params.id), getRouteParam(req.params.imageId, 'imageId'), req.body);
  return sendSuccess(res, 200, 'Product image updated successfully', image);
}

export async function remove(req: Request, res: Response) {
  const result = await softDeleteProductImage(getRouteParam(req.params.id), getRouteParam(req.params.imageId, 'imageId'));
  return sendSuccess(res, 200, 'Product image deleted successfully', result);
}
