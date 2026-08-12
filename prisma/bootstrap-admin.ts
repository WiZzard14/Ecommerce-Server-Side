import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const name = process.env.INITIAL_ADMIN_NAME?.trim();
  const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD;

  if (!name && !email && !password) {
    console.log('Initial admin bootstrap skipped: INITIAL_ADMIN_* variables are not configured.');
    return;
  }
  if (!name || !email || !password) {
    throw new Error('Set INITIAL_ADMIN_NAME, INITIAL_ADMIN_EMAIL and INITIAL_ADMIN_PASSWORD together.');
  }
  if (password.length < 10) throw new Error('INITIAL_ADMIN_PASSWORD must be at least 10 characters.');

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.upsert({
    where: { email },
    update: { name, role: UserRole.ADMIN, status: 'ACTIVE', isDeleted: false, deletedAt: null },
    create: { name, email, password: passwordHash, role: UserRole.ADMIN, status: 'ACTIVE' },
  });
  console.log(`Initial admin is ready: ${email}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
