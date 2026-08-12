import bcrypt from 'bcrypt';
import type { UserRole, UserStatus } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/ApiError';
import { getPagination, getPaginationMeta } from '../../utils/pagination';

const userSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  avatarUrl: true,
  role: true,
  status: true,
  isDeleted: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role?: UserRole;
  status?: UserStatus;
}

export interface UpdateUserInput {
  name?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role?: UserRole;
  status?: UserStatus;
  password?: string;
}

export async function createUser(input: CreateUserInput) {
  const email = input.email.trim().toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  return prisma.user.create({
    data: {
      ...input,
      name: input.name.trim(),
      email,
      password: await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS),
    },
    select: userSelect,
  });
}

export async function getUsers(query: Record<string, unknown>) {
  const { page, limit, skip } = getPagination(query);
  const search = typeof query.search === 'string' ? query.search.trim() : undefined;
  const status = typeof query.status === 'string' ? (query.status as UserStatus) : undefined;
  const role = typeof query.role === 'string' ? (query.role as UserRole) : undefined;

  const where = {
    isDeleted: false,
    ...(status ? { status } : {}),
    ...(role ? { role } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { email: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [data, total] = await prisma.$transaction([
    prisma.user.findMany({ where, select: userSelect, skip, take: limit, orderBy: { createdAt: 'desc' } }),
    prisma.user.count({ where }),
  ]);

  return { data, meta: getPaginationMeta(page, limit, total) };
}

export async function getUserById(id: string) {
  const user = await prisma.user.findFirst({ where: { id, isDeleted: false }, select: userSelect });
  if (!user) throw new ApiError(404, 'User not found');
  return user;
}

export async function updateUser(id: string, input: UpdateUserInput) {
  await getUserById(id);
  const data = { ...input };
  if (input.password) data.password = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);

  return prisma.user.update({ where: { id }, data, select: userSelect });
}

export async function softDeleteUser(id: string) {
  await getUserById(id);
  return prisma.user.update({
    where: { id },
    data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
    select: userSelect,
  });
}
