import bcrypt from 'bcrypt';
import { UserStatus } from '@prisma/client';
import { env } from '../../config/env';
import { signAccessToken } from '../../lib/jwt';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/ApiError';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  avatarUrl: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function registerUser(input: RegisterInput) {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new ApiError(409, 'An account with this email already exists');

  const password = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      name: input.name.trim(),
      email,
      password,
      phone: input.phone?.trim(),
    },
    select: publicUserSelect,
  });

  const token = signAccessToken({ userId: user.id, email: user.email, role: user.role });
  return { user, token };
}

export async function loginUser(emailInput: string, password: string) {
  const email = emailInput.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || user.isDeleted || user.status !== UserStatus.ACTIVE) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const validPassword = await bcrypt.compare(password, user.password);
  if (!validPassword) throw new ApiError(401, 'Invalid email or password');

  const safeUser = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: publicUserSelect,
  });
  const token = signAccessToken({ userId: user.id, email: user.email, role: user.role });

  return { user: safeUser, token };
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findFirst({
    where: { id: userId, isDeleted: false },
    select: publicUserSelect,
  });
  if (!user) throw new ApiError(404, 'User not found');
  return user;
}
