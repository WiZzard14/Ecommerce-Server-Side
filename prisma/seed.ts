import { PrismaClient, ProductStatus, ReviewStatus, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';

export const seedPrisma = new PrismaClient();
const prisma = seedPrisma;


export const DEMO_PRODUCT_MEDIA: Record<string, string> = {
  'studio-wireless-headphones': '/product-images/studio-wireless-headphones.svg',
  'pocket-bluetooth-speaker': '/product-images/pocket-bluetooth-speaker.svg',
  'mechanical-desk-keyboard': '/product-images/mechanical-desk-keyboard.svg',
  'ergonomic-laptop-stand': '/product-images/ergonomic-laptop-stand.svg',
  'minimal-daypack': '/product-images/minimal-daypack.svg',
  'insulated-travel-bottle': '/product-images/insulated-travel-bottle.svg',
  'braided-usb-c-cable': '/product-images/braided-usb-c-cable.svg',
  'tech-organizer-pouch': '/product-images/tech-organizer-pouch.svg',
};

export async function ensureDemoProductMedia() {
  for (const [slug, fallbackUrl] of Object.entries(DEMO_PRODUCT_MEDIA)) {
    const product = await prisma.product.findUnique({ where: { slug } });
    if (!product || product.isDeleted) continue;

    const currentImages = await prisma.productImage.findMany({
      where: { productId: product.id, isDeleted: false },
      orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    });

    const preferredUrl = product.imageUrl?.trim() || currentImages[0]?.url || fallbackUrl;
    let primary = currentImages.find((image) => image.isPrimary);

    if (!currentImages.length) {
      primary = await prisma.productImage.create({
        data: { productId: product.id, url: preferredUrl, altText: product.name, isPrimary: true, sortOrder: 0 },
      });
    } else if (!primary) {
      primary = await prisma.productImage.update({ where: { id: currentImages[0].id }, data: { isPrimary: true } });
    }

    if (!product.imageUrl) {
      await prisma.product.update({ where: { id: product.id }, data: { imageUrl: primary?.url || fallbackUrl } });
    }
  }
}

export async function seed() {
  const adminPassword = await bcrypt.hash('Admin123!', 12);
  const userPassword = await bcrypt.hash('Customer123!', 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      name: 'System Admin',
      email: 'admin@example.com',
      password: adminPassword,
      role: UserRole.ADMIN,
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: 'customer@example.com' },
    update: {},
    create: {
      name: 'Demo Customer',
      email: 'customer@example.com',
      password: userPassword,
      phone: '+8801700000000',
    },
  });

  const categoryData = [
    ['Electronics', 'electronics', 'Audio, mobile and everyday smart technology.'],
    ['Workspace', 'workspace', 'Clean tools for focused desks and productive days.'],
    ['Lifestyle', 'lifestyle', 'Practical everyday products with a modern edge.'],
    ['Accessories', 'accessories', 'Small essentials that complete your setup.'],
  ] as const;

  const categories = new Map<string, { id: string }>();
  for (const [name, slug, description] of categoryData) {
    const category = await prisma.category.upsert({
      where: { slug },
      update: { name, description, status: 'ACTIVE', isDeleted: false, deletedAt: null },
      create: { name, slug, description },
    });
    categories.set(slug, category);
  }

  const productData = [
    { name: 'Studio Wireless Headphones', slug: 'studio-wireless-headphones', description: 'Comfortable over-ear wireless headphones with balanced sound, long battery life and a minimalist finish.', price: 79.99, stock: 50, category: 'electronics', image: '/product-images/studio-wireless-headphones.svg' },
    { name: 'Pocket Bluetooth Speaker', slug: 'pocket-bluetooth-speaker', description: 'Compact portable speaker with crisp audio, durable construction and all-day battery for work or travel.', price: 44.5, stock: 34, category: 'electronics', image: '/product-images/pocket-bluetooth-speaker.svg' },
    { name: 'Mechanical Desk Keyboard', slug: 'mechanical-desk-keyboard', description: 'A tactile compact keyboard designed for focused typing, clean cable management and comfortable daily use.', price: 89.0, stock: 26, category: 'workspace', image: '/product-images/mechanical-desk-keyboard.svg' },
    { name: 'Ergonomic Laptop Stand', slug: 'ergonomic-laptop-stand', description: 'Aluminium laptop riser that improves desk posture, airflow and screen alignment without clutter.', price: 38.0, stock: 41, category: 'workspace', image: '/product-images/ergonomic-laptop-stand.svg' },
    { name: 'Minimal Daypack', slug: 'minimal-daypack', description: 'A lightweight structured backpack with padded laptop storage and organized pockets for commuting.', price: 62.0, stock: 22, category: 'lifestyle', image: '/product-images/minimal-daypack.svg' },
    { name: 'Insulated Travel Bottle', slug: 'insulated-travel-bottle', description: 'Double-wall stainless steel bottle that keeps drinks at temperature and fits standard cup holders.', price: 27.95, stock: 68, category: 'lifestyle', image: '/product-images/insulated-travel-bottle.svg' },
    { name: 'Braided USB-C Cable', slug: 'braided-usb-c-cable', description: 'Durable high-speed USB-C cable with reinforced connectors for charging and everyday data transfer.', price: 16.5, stock: 90, category: 'accessories', image: '/product-images/braided-usb-c-cable.svg' },
    { name: 'Tech Organizer Pouch', slug: 'tech-organizer-pouch', description: 'Structured organizer for chargers, cables, adapters and small accessories with flexible internal pockets.', price: 31.0, stock: 45, category: 'accessories', image: '/product-images/tech-organizer-pouch.svg' },
  ] as const;

  const createdProducts = [];
  for (const item of productData) {
    const product = await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        description: item.description,
        price: item.price,
        stock: item.stock,
        status: ProductStatus.ACTIVE,
        categoryId: categories.get(item.category)!.id,
        imageUrl: item.image,
        isDeleted: false,
        deletedAt: null,
      },
      create: {
        name: item.name,
        slug: item.slug,
        description: item.description,
        price: item.price,
        stock: item.stock,
        status: ProductStatus.ACTIVE,
        categoryId: categories.get(item.category)!.id,
        imageUrl: item.image,
      },
    });
    const existingImage = await prisma.productImage.findFirst({ where: { productId: product.id, url: item.image, isDeleted: false } });
    if (!existingImage) {
      await prisma.productImage.create({ data: { productId: product.id, url: item.image, altText: item.name, isPrimary: true, sortOrder: 0 } });
    }
    createdProducts.push(product);
  }

  const featuredProduct = createdProducts[0];
  await prisma.review.upsert({
    where: { userId_productId: { userId: customer.id, productId: featuredProduct.id } },
    update: { rating: 5, comment: 'Comfortable, simple and exactly what I needed for focused work.', status: ReviewStatus.APPROVED, isDeleted: false, deletedAt: null },
    create: { userId: customer.id, productId: featuredProduct.id, rating: 5, comment: 'Comfortable, simple and exactly what I needed for focused work.', status: ReviewStatus.APPROVED },
  });

  await ensureDemoProductMedia();

  console.log('Seed complete.');
  console.log(`Admin: ${admin.email} / Admin123!`);
  console.log(`Customer: ${customer.email} / Customer123!`);
}

if (require.main === module) {
  seed()
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
