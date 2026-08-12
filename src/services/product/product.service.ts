import type { ProductStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/ApiError';
import { getPagination, getPaginationMeta } from '../../utils/pagination';
import { toSlug } from '../../utils/slug';

export interface ProductInput {
  name: string;
  slug?: string;
  description: string;
  price: number;
  stock: number;
  imageUrl?: string | null;
  status?: ProductStatus;
  categoryId: string;
}

export type ProductUpdateInput = Partial<ProductInput>;

const imageInclude = {
  where: { isDeleted: false },
  orderBy: [{ isPrimary: 'desc' as const }, { sortOrder: 'asc' as const }, { createdAt: 'asc' as const }],
  select: {
    id: true,
    url: true,
    pathname: true,
    altText: true,
    isPrimary: true,
    sortOrder: true,
    createdAt: true,
    updatedAt: true,
  },
};

export async function createProduct(input: ProductInput) {
  const category = await prisma.category.findFirst({ where: { id: input.categoryId, isDeleted: false } });
  if (!category) throw new ApiError(400, 'Valid categoryId is required');

  const imageUrl = input.imageUrl?.trim() || null;
  return prisma.product.create({
    data: {
      ...input,
      imageUrl,
      name: input.name.trim(),
      slug: toSlug(input.slug || input.name),
      ...(imageUrl
        ? {
            images: {
              create: {
                url: imageUrl,
                altText: input.name.trim(),
                isPrimary: true,
                sortOrder: 0,
              },
            },
          }
        : {}),
    },
    include: { category: true, images: imageInclude },
  });
}

export async function getProducts(query: Record<string, unknown>) {
  const { page, limit, skip } = getPagination(query);
  const search = typeof query.search === 'string' ? query.search.trim() : undefined;
  const categoryId = typeof query.categoryId === 'string' ? query.categoryId : undefined;
  const status = typeof query.status === 'string' ? (query.status as ProductStatus) : undefined;
  const minPrice = query.minPrice !== undefined ? Number(query.minPrice) : undefined;
  const maxPrice = query.maxPrice !== undefined ? Number(query.maxPrice) : undefined;

  const where = {
    isDeleted: false,
    ...(categoryId ? { categoryId } : {}),
    ...(status ? { status } : {}),
    ...(Number.isFinite(minPrice) || Number.isFinite(maxPrice)
      ? {
          price: {
            ...(Number.isFinite(minPrice) ? { gte: minPrice } : {}),
            ...(Number.isFinite(maxPrice) ? { lte: maxPrice } : {}),
          },
        }
      : {}),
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
    prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: imageInclude,
        _count: { select: { reviews: { where: { isDeleted: false, status: 'APPROVED' } } } },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return { data, meta: getPaginationMeta(page, limit, total) };
}

export async function getProductById(id: string) {
  const product = await prisma.product.findFirst({
    where: { id, isDeleted: false },
    include: {
      category: true,
      images: imageInclude,
      reviews: {
        where: { isDeleted: false, status: 'APPROVED' },
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          user: { select: { id: true, name: true, avatarUrl: true } },
        },
      },
    },
  });
  if (!product) throw new ApiError(404, 'Product not found');
  return product;
}

export async function updateProduct(id: string, input: ProductUpdateInput) {
  const existingProduct = await getProductById(id);
  if (input.categoryId) {
    const category = await prisma.category.findFirst({ where: { id: input.categoryId, isDeleted: false } });
    if (!category) throw new ApiError(400, 'Valid categoryId is required');
  }

  const slug = input.slug ? toSlug(input.slug) : input.name ? toSlug(input.name) : undefined;
  const { imageUrl, ...baseInput } = input;
  await prisma.product.update({
    where: { id },
    data: { ...baseInput, ...(slug ? { slug } : {}) },
  });

  if (typeof imageUrl === 'string' && imageUrl.trim()) {
    const normalizedUrl = imageUrl.trim();
    let image = await prisma.productImage.findFirst({ where: { productId: id, url: normalizedUrl, isDeleted: false } });
    if (!image) {
      const count = await prisma.productImage.count({ where: { productId: id, isDeleted: false } });
      image = await prisma.productImage.create({
        data: {
          productId: id,
          url: normalizedUrl,
          altText: input.name || existingProduct.name,
          isPrimary: false,
          sortOrder: count,
        },
      });
    }
    await prisma.$transaction([
      prisma.productImage.updateMany({ where: { productId: id, id: { not: image.id }, isDeleted: false }, data: { isPrimary: false } }),
      prisma.productImage.update({ where: { id: image.id }, data: { isPrimary: true } }),
      prisma.product.update({ where: { id }, data: { imageUrl: normalizedUrl } }),
    ]);
  } else if (imageUrl === null) {
    const primary = await prisma.productImage.findFirst({ where: { productId: id, isDeleted: false, isPrimary: true } });
    await prisma.product.update({ where: { id }, data: { imageUrl: primary?.url ?? null } });
  }

  return getProductById(id);
}

export async function softDeleteProduct(id: string) {
  await getProductById(id);
  return prisma.product.update({
    where: { id },
    data: { isDeleted: true, deletedAt: new Date(), status: 'INACTIVE' },
  });
}
