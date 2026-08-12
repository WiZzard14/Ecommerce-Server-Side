import { PrismaClient } from '@prisma/client';
import { ensureDemoProductMedia, seed, seedPrisma } from './seed';

const prisma = new PrismaClient();

async function main() {
  const [users, categories, products] = await Promise.all([
    prisma.user.count(),
    prisma.category.count(),
    prisma.product.count(),
  ]);

  if (users === 0 && categories === 0 && products === 0) {
    await seed();
    console.log('Initial demo data is ready.');
  } else {
    await ensureDemoProductMedia();
    console.log('Existing application data kept. Demo product media checked/repaired.');
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.all([prisma.$disconnect(), seedPrisma.$disconnect()]);
  });
