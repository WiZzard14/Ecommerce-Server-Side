import type { Request, Response } from 'express';
import { createUser, getUserById, getUsers, softDeleteUser, updateUser } from '../services/user/user.service';
import { sendSuccess } from '../utils/apiResponse';
import { getRouteParam } from '../utils/routeParam';

export async function create(req: Request, res: Response) {
  const user = await createUser(req.body);
  return sendSuccess(res, 201, 'User created successfully', user);
}

export async function getAll(req: Request, res: Response) {
  const result = await getUsers(req.query as Record<string, unknown>);
  return sendSuccess(res, 200, 'Users retrieved successfully', result.data, result.meta);
}

export async function getById(req: Request, res: Response) {
  const user = await getUserById(getRouteParam(req.params.id));
  return sendSuccess(res, 200, 'User retrieved successfully', user);
}

export async function update(req: Request, res: Response) {
  const user = await updateUser(getRouteParam(req.params.id), req.body);
  return sendSuccess(res, 200, 'User updated successfully', user);
}

export async function remove(req: Request, res: Response) {
  const user = await softDeleteUser(getRouteParam(req.params.id));
  return sendSuccess(res, 200, 'User deleted successfully', user);
}
