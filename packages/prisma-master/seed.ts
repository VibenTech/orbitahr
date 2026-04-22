import { PrismaClient } from './client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const email = process.env['PLATFORM_ADMIN_EMAIL'];
  const password = process.env['PLATFORM_ADMIN_PASSWORD'];
  const name = process.env['PLATFORM_ADMIN_NAME'] ?? 'Platform Admin';

  if (!email || !password) {
    console.error('ERROR: PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD must be set');
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.platformAdmin.upsert({
    where: { email },
    update: { passwordHash, name, isActive: true },
    create: { email, passwordHash, name, isActive: true },
  });

  console.log(`[seed] Platform admin ready: ${admin.email} (id=${admin.id})`);
}

main()
  .catch((e) => {
    console.error('[seed] Failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
