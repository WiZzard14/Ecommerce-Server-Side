import type { Request, Response } from 'express';
import { getCurrentUser, loginUser, registerUser } from '../services/auth/auth.service';
import { sendSuccess } from '../utils/apiResponse';

export async function register(req: Request, res: Response) {
  const result = await registerUser(req.body);
  return sendSuccess(res, 201, 'User registered successfully', result);
}

export async function login(req: Request, res: Response) {
  const result = await loginUser(req.body.email, req.body.password);
  return sendSuccess(res, 200, 'Login successful', result);
}

export async function me(req: Request, res: Response) {
  const user = await getCurrentUser(req.authUser!.id);
  return sendSuccess(res, 200, 'Current user retrieved successfully', user);
}
