import { Prisma, type ReviewStatus, type UserRole } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/ApiError';
import { getPagination, getPaginationMeta } from '../../utils/pagination';

export interface CreateReviewInput {
  productId: string;
  rating: number;
  comment?: string;
}

export interface UpdateReviewInput {
  rating?: number;
  comment?: string | null;
  status?: ReviewStatus;
}

interface Actor {
  id: string;
  role: UserRole;
}

const reviewInclude = {
  user: { select: { id: true, name: true, avatarUrl: true } },
  product: { select: { id: true, name: true, slug: true } },
} as const;

export async function createReview(userId: string, input: CreateReviewInput) {
  const product = await prisma.product.findFirst({
    where: { id: input.productId, isDeleted: false, status: 'ACTIVE' },
    select: { id: true },
  });
  if (!product) throw new ApiError(404, 'Product not found or unavailable');

  const existing = await prisma.review.findUnique({
    where: { userId_productId: { userId, productId: input.productId } },
  });
  if (existing && !existing.isDeleted) throw new ApiError(409, 'You have already reviewed this product');

  if (existing?.isDeleted) {
    return prisma.review.update({
      where: { id: existing.id },
      data: {
        rating: input.rating,
        comment: input.comment,
        status: 'PENDING',
        isDeleted: false,
        deletedAt: null,
      },
      include: reviewInclude,
    });
  }

  return prisma.review.create({
    data: { ...input, userId },
    include: reviewInclude,
  });
}

function buildReviewFilters(query: Record<string, unknown>, includeStatus = false): Prisma.ReviewWhereInput {
  const search = typeof query.search === 'string' ? query.search.trim() : undefined;
  const productId = typeof query.productId === 'string' ? query.productId : undefined;
  const rating = query.rating !== undefined ? Number(query.rating) : undefined;
  const status = includeStatus && typeof query.status === 'string' ? (query.status as ReviewStatus) : undefined;

  return {
    isDeleted: false,
    product: { is: { isDeleted: false } },
    ...(status ? { status } : {}),
    ...(productId ? { productId } : {}),
    ...(Number.isFinite(rating) ? { rating } : {}),
    ...(search
      ? {
          OR: [
            { comment: { contains: search, mode: 'insensitive' } },
            { user: { is: { name: { contains: search, mode: 'insensitive' } } } },
            { product: { is: { name: { contains: search, mode: 'insensitive' } } } },
          ],
        }
      : {}),
  };
}

export async function getReviews(query: Record<string, unknown>) {
  const { page, limit, skip } = getPagination(query);
  const where: Prisma.ReviewWhereInput = {
    ...buildReviewFilters(query),
    status: 'APPROVED',
  };

  const [data, total] = await prisma.$transaction([
    prisma.review.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: reviewInclude,
    }),
    prisma.review.count({ where }),
  ]);

  return { data, meta: getPaginationMeta(page, limit, total) };
}

export async function getReviewsForAdmin(query: Record<string, unknown>) {
  const { page, limit, skip } = getPagination(query);
  const where = buildReviewFilters(query, true);

  const [data, total] = await prisma.$transaction([
    prisma.review.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: reviewInclude,
    }),
    prisma.review.count({ where }),
  ]);

  return { data, meta: getPaginationMeta(page, limit, total) };
}

async function findReviewById(id: string) {
  const review = await prisma.review.findFirst({
    where: { id, isDeleted: false },
    include: reviewInclude,
  });
  if (!review) throw new ApiError(404, 'Review not found');
  return review;
}

export async function getReviewById(id: string) {
  const review = await findReviewById(id);
  if (review.status !== 'APPROVED') throw new ApiError(404, 'Review not found');
  return review;
}

export async function getReviewByIdForAdmin(id: string) {
  return findReviewById(id);
}

export async function updateReview(id: string, actor: Actor, input: UpdateReviewInput) {
  const review = await findReviewById(id);
  if (actor.role !== 'ADMIN' && review.userId !== actor.id) {
    throw new ApiError(403, 'You can only update your own reviews');
  }

  const data: UpdateReviewInput = { ...input };
  if (actor.role !== 'ADMIN') {
    delete data.status;
    data.status = 'PENDING';
  }

  return prisma.review.update({ where: { id }, data, include: reviewInclude });
}

export async function softDeleteReview(id: string, actor: Actor) {
  const review = await findReviewById(id);
  if (actor.role !== 'ADMIN' && review.userId !== actor.id) {
    throw new ApiError(403, 'You can only delete your own reviews');
  }

  return prisma.review.update({
    where: { id },
    data: { isDeleted: true, deletedAt: new Date(), status: 'HIDDEN' },
    include: reviewInclude,
  });
}
