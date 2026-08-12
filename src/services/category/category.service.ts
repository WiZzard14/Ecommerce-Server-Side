import type { CategoryStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/ApiError';
import { getPagination, getPaginationMeta } from '../../utils/pagination';
import { toSlug } from '../../utils/slug';

export interface CategoryInput {
  name: string;
  slug?: string;
  description?: string | null;
  status?: CategoryStatus;
}

export async function createCategory(input: CategoryInput) {
  const slug = toSlug(input.slug || input.name);
  return prisma.category.create({
    data: { ...input, name: input.name.trim(), slug },
  });
}

export async function getCategories(query: Record<string, unknown>) {
  const { page, limit, skip } = getPagination(query);
  const search = typeof query.search === 'string' ? query.search.trim() : undefined;
  const status = typeof query.status === 'string' ? (query.status as CategoryStatus) : undefined;

  const where = {
    isDeleted: false,
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { description: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {}),
  };

  const [data, total] = await prisma.$transaction([
    prisma.category.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { products: { where: { isDeleted: false } } } } },
    }),
    prisma.category.count({ where }),
  ]);

  return { data, meta: getPaginationMeta(page, limit, total) };
}

export async function getCategoryById(id: string) {
  const category = await prisma.category.findFirst({
    where: { id, isDeleted: false },
    include: { _count: { select: { products: { where: { isDeleted: false } } } } },
  });
  if (!category) throw new ApiError(404, 'Category not found');
  return category;
}

export async function updateCategory(id: string, input: Partial<CategoryInput>) {
  await getCategoryById(id);
  const slug = input.slug ? toSlug(input.slug) : input.name ? toSlug(input.name) : undefined;
  return prisma.category.update({
    where: { id },
    data: { ...input, ...(slug ? { slug } : {}) },
  });
}

export async function softDeleteCategory(id: string) {
  await getCategoryById(id);
  const activeProducts = await prisma.product.count({ where: { categoryId: id, isDeleted: false } });
  if (activeProducts > 0) throw new ApiError(409, 'Cannot delete a category that still contains products');

  return prisma.category.update({
    where: { id },
    data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
  });
}
