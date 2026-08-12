import { OrderStatus, Prisma, type UserRole } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { ApiError } from '../../utils/ApiError';
import { getPagination, getPaginationMeta } from '../../utils/pagination';

export interface CreateOrderInput {
  shippingAddress: string;
  notes?: string;
  items: Array<{ productId: string; quantity: number }>;
}

export interface UpdateOrderInput {
  shippingAddress?: string;
  notes?: string | null;
  status?: OrderStatus;
}

interface Actor {
  id: string;
  role: UserRole;
}

const orderInclude = {
  user: { select: { id: true, name: true, email: true } },
  items: {
    where: { isDeleted: false },
    include: { product: { select: { id: true, name: true, slug: true, imageUrl: true } } },
  },
} as const;

function generateOrderNumber() {
  return `ORD-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
}

export async function createOrder(userId: string, input: CreateOrderInput) {
  const uniqueIds = new Set(input.items.map((item) => item.productId));
  if (uniqueIds.size !== input.items.length) throw new ApiError(400, 'Duplicate products are not allowed in one order');

  return prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({
      where: {
        id: { in: [...uniqueIds] },
        isDeleted: false,
        status: 'ACTIVE',
      },
    });

    if (products.length !== uniqueIds.size) throw new ApiError(400, 'One or more products are unavailable');
    const productMap = new Map(products.map((product) => [product.id, product]));
    let total = new Prisma.Decimal(0);

    const orderItems = input.items.map((item) => {
      const product = productMap.get(item.productId);
      if (!product) throw new ApiError(400, 'Product not found');
      if (product.stock < item.quantity) {
        throw new ApiError(409, `Insufficient stock for ${product.name}`);
      }
      const subtotal = product.price.mul(item.quantity);
      total = total.add(subtotal);
      return {
        productId: product.id,
        quantity: item.quantity,
        unitPrice: product.price,
        subtotal,
      };
    });

    for (const item of input.items) {
      const updated = await tx.product.updateMany({
        where: { id: item.productId, isDeleted: false, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (updated.count !== 1) throw new ApiError(409, 'Stock changed while placing the order. Please try again.');
    }

    return tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        userId,
        shippingAddress: input.shippingAddress,
        notes: input.notes,
        totalAmount: total,
        items: { create: orderItems },
      },
      include: orderInclude,
    });
  });
}

export async function getOrders(actor: Actor, query: Record<string, unknown>) {
  const { page, limit, skip } = getPagination(query);
  const status = typeof query.status === 'string' ? (query.status as OrderStatus) : undefined;
  const where = {
    isDeleted: false,
    ...(actor.role === 'USER' ? { userId: actor.id } : {}),
    ...(status ? { status } : {}),
  };

  const [data, total] = await prisma.$transaction([
    prisma.order.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include: orderInclude }),
    prisma.order.count({ where }),
  ]);

  return { data, meta: getPaginationMeta(page, limit, total) };
}

export async function getOrderById(id: string, actor: Actor) {
  const order = await prisma.order.findFirst({
    where: {
      id,
      isDeleted: false,
      ...(actor.role === 'USER' ? { userId: actor.id } : {}),
    },
    include: orderInclude,
  });
  if (!order) throw new ApiError(404, 'Order not found');
  return order;
}

export async function updateOrder(id: string, actor: Actor, input: UpdateOrderInput) {
  const order = await getOrderById(id, actor);
  const data: UpdateOrderInput = { ...input };

  if (actor.role === 'USER') {
    if (order.status !== OrderStatus.PENDING) throw new ApiError(409, 'Only pending orders can be edited or cancelled');
    if (data.status && data.status !== OrderStatus.CANCELLED) {
      throw new ApiError(403, 'Users may only cancel a pending order');
    }
  }

  if (actor.role === 'ADMIN' && data.status && data.status !== order.status) {
    const transitions: Record<OrderStatus, OrderStatus[]> = {
      PENDING: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
      CONFIRMED: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
      PROCESSING: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
      SHIPPED: [OrderStatus.DELIVERED],
      DELIVERED: [],
      CANCELLED: [],
    };
    if (!transitions[order.status].includes(data.status)) {
      throw new ApiError(409, `Invalid order status transition: ${order.status} -> ${data.status}`);
    }
  }

  if (data.status === OrderStatus.CANCELLED && order.status !== OrderStatus.CANCELLED) {
    return prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: { id, isDeleted: false, status: order.status },
        data,
      });
      if (claimed.count !== 1) {
        throw new ApiError(409, 'Order changed while cancelling. Refresh and try again.');
      }

      for (const item of order.items) {
        await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
      }
      await tx.orderItem.updateMany({
        where: { orderId: id, isDeleted: false },
        data: { status: 'CANCELLED' },
      });
      return tx.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
    });
  }

  if (data.status && data.status !== order.status) {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({
        where: { id, isDeleted: false, status: order.status },
        data,
      });
      if (updated.count !== 1) {
        throw new ApiError(409, 'Order changed while updating. Refresh and try again.');
      }
      return tx.order.findUniqueOrThrow({ where: { id }, include: orderInclude });
    });
  }

  return prisma.order.update({ where: { id }, data, include: orderInclude });
}

export async function softDeleteOrder(id: string, actor: Actor) {
  const order = await getOrderById(id, actor);
  const shouldRestoreInventory = new Set<OrderStatus>([
    OrderStatus.PENDING,
    OrderStatus.CONFIRMED,
    OrderStatus.PROCESSING,
  ]).has(order.status);
  const deletedAt = new Date();

  return prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id, isDeleted: false, status: order.status },
      data: {
        isDeleted: true,
        deletedAt,
        ...(shouldRestoreInventory ? { status: OrderStatus.CANCELLED } : {}),
      },
    });
    if (claimed.count !== 1) {
      throw new ApiError(409, 'Order changed while deleting. Refresh and try again.');
    }

    if (shouldRestoreInventory) {
      for (const item of order.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }

    await tx.orderItem.updateMany({
      where: { orderId: id, isDeleted: false },
      data: {
        isDeleted: true,
        deletedAt,
        ...(shouldRestoreInventory ? { status: 'CANCELLED' } : {}),
      },
    });

    return tx.order.findUniqueOrThrow({ where: { id } });
  });
}
