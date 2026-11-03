import bcrypt from 'bcryptjs';
import type { PrismaClient } from '@prisma/master-client';

export async function bootstrapPlatformAdmin(prisma: PrismaClient): Promise<void> {
  const count = await prisma.platformAdmin.count();
  if (count > 0) return;

  const email = process.env['PLATFORM_ADMIN_EMAIL'];
  const password = process.env['PLATFORM_ADMIN_PASSWORD'];

  if (!email || !password) {
    console.warn('[bootstrap] PLATFORM_ADMIN_EMAIL or PLATFORM_ADMIN_PASSWORD not set — skipping admin bootstrap');
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await prisma.platformAdmin.create({
    data: {
      email,
      passwordHash,
      name: 'Platform Admin',
      isActive: true,
      cmsRole: 'OWNER',
    },
  });

  const ownerRole = await prisma.platformRole.findUnique({ where: { id: 'platform-owner' } });
  if (!ownerRole) throw new Error('[bootstrap] Platform Owner role is missing; apply master database migrations first');
  await prisma.platformRoleAssignment.create({
    data: { adminId: admin.id, roleId: ownerRole.id, assignedById: admin.id },
  });

  console.log(`[bootstrap] Platform admin bootstrapped: ${email}`);
}
