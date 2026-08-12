import type { Request, Response } from 'express';
import { createOrder, getOrderById, getOrders, softDeleteOrder, updateOrder } from '../services/order/order.service';
import { sendSuccess } from '../utils/apiResponse';
import { getRouteParam } from '../utils/routeParam';

function actor(req: Request) {
  return { id: req.authUser!.id, role: req.authUser!.role };
}

export async function create(req: Request, res: Response) {
  const order = await createOrder(req.authUser!.id, req.body);
  return sendSuccess(res, 201, 'Order created successfully', order);
}

export async function getAll(req: Request, res: Response) {
  const result = await getOrders(actor(req), req.query as Record<string, unknown>);
  return sendSuccess(res, 200, 'Orders retrieved successfully', result.data, result.meta);
}

export async function getById(req: Request, res: Response) {
  const order = await getOrderById(getRouteParam(req.params.id), actor(req));
  return sendSuccess(res, 200, 'Order retrieved successfully', order);
}

export async function update(req: Request, res: Response) {
  const order = await updateOrder(getRouteParam(req.params.id), actor(req), req.body);
  return sendSuccess(res, 200, 'Order updated successfully', order);
}

export async function remove(req: Request, res: Response) {
  const order = await softDeleteOrder(getRouteParam(req.params.id), actor(req));
  return sendSuccess(res, 200, 'Order deleted successfully', order);
}
