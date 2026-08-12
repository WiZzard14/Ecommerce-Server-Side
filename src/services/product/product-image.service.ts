import { del, put } from '@vercel/blob';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/ApiError';
import { getProductById } from './product.service';

interface ImageMetaInput {
  altText?: string | null;
  isPrimary?: boolean;
  sortOrder?: number;
}

function normalizeAltText(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, 180) : null;
}

async function assertImageCapacity(productId: string) {
  const count = await prisma.productImage.count({ where: { productId, isDeleted: false } });
  if (count >= 12) throw new ApiError(409, 'A product can have up to 12 active images');
  return count;
}

async function nextSortOrder(productId: string) {
  const last = await prisma.productImage.findFirst({
    where: { productId, isDeleted: false },
    orderBy: { sortOrder: 'desc' },
    select: { sortOrder: true },
  });
  return (last?.sortOrder ?? -1) + 1;
}

async function makePrimary(productId: string, imageId: string, imageUrl: string) {
  await prisma.$transaction([
    prisma.productImage.updateMany({
      where: { productId, id: { not: imageId }, isDeleted: false },
      data: { isPrimary: false },
    }),
    prisma.productImage.update({ where: { id: imageId }, data: { isPrimary: true } }),
    prisma.product.update({ where: { id: productId }, data: { imageUrl } }),
  ]);
}

export async function uploadProductImage(productId: string, file: Express.Multer.File, input: ImageMetaInput = {}) {
  const product = await getProductById(productId);
  const existingCount = await assertImageCapacity(productId);
  const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'product-image';
  let blob: Awaited<ReturnType<typeof put>>;
  try {
    blob = await put(`products/${productId}/${safeName}`, file.buffer, {
      access: 'public',
      addRandomSuffix: true,
      contentType: file.mimetype,
      cacheControlMaxAge: 60 * 60 * 24 * 30,
    });
  } catch (error) {
    console.error('Vercel Blob upload failed.', error);
    throw new ApiError(
      503,
      'Product image storage is unavailable. Connect Vercel Blob to the backend project (OIDC or Blob credentials), or add an external image URL.',
    );
  }

  const isPrimary = input.isPrimary ?? existingCount === 0;
  try {
    const image = await prisma.productImage.create({
      data: {
        productId,
        url: blob.url,
        pathname: blob.pathname,
        altText: normalizeAltText(input.altText) || product.name,
        isPrimary,
        sortOrder: input.sortOrder ?? (await nextSortOrder(productId)),
      },
    });
    if (isPrimary) await makePrimary(productId, image.id, image.url);
    return prisma.productImage.findUniqueOrThrow({ where: { id: image.id } });
  } catch (error) {
    try { await del(blob.url); } catch { /* best-effort orphan cleanup */ }
    throw error;
  }
}

export async function addProductImageUrl(productId: string, url: string, input: ImageMetaInput = {}) {
  const product = await getProductById(productId);
  const existingCount = await assertImageCapacity(productId);
  const isPrimary = input.isPrimary ?? existingCount === 0;
  const image = await prisma.productImage.create({
    data: {
      productId,
      url,
      altText: normalizeAltText(input.altText) || product.name,
      isPrimary,
      sortOrder: input.sortOrder ?? (await nextSortOrder(productId)),
    },
  });

  if (isPrimary) await makePrimary(productId, image.id, image.url);
  return prisma.productImage.findUniqueOrThrow({ where: { id: image.id } });
}

export async function updateProductImage(productId: string, imageId: string, input: ImageMetaInput) {
  await getProductById(productId);
  const image = await prisma.productImage.findFirst({ where: { id: imageId, productId, isDeleted: false } });
  if (!image) throw new ApiError(404, 'Product image not found');

  const updated = await prisma.productImage.update({
    where: { id: imageId },
    data: {
      ...(input.altText !== undefined ? { altText: normalizeAltText(input.altText) } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });

  if (input.isPrimary) await makePrimary(productId, imageId, image.url);
  return prisma.productImage.findUniqueOrThrow({ where: { id: updated.id } });
}

export async function softDeleteProductImage(productId: string, imageId: string) {
  await getProductById(productId);
  const image = await prisma.productImage.findFirst({ where: { id: imageId, productId, isDeleted: false } });
  if (!image) throw new ApiError(404, 'Product image not found');

  await prisma.productImage.update({
    where: { id: imageId },
    data: { isDeleted: true, deletedAt: new Date(), isPrimary: false },
  });

  if (image.pathname) {
    try {
      await del(image.url);
    } catch (error) {
      console.warn('Blob deletion failed; database image record was still soft-deleted.', error);
    }
  }

  if (image.isPrimary) {
    const replacement = await prisma.productImage.findFirst({
      where: { productId, isDeleted: false },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    if (replacement) {
      await makePrimary(productId, replacement.id, replacement.url);
    } else {
      await prisma.product.update({ where: { id: productId }, data: { imageUrl: null } });
    }
  }

  return { id: imageId };
}
