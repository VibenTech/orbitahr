import bcrypt from 'bcryptjs';
import type { PrismaClient } from '@prisma/master-client';

export async function bootstrapPlatformAdmin(prisma: PrismaClient): Promise<void> {
  const email = process.env['PLATFORM_ADMIN_EMAIL'];
  const password = process.env['PLATFORM_ADMIN_PASSWORD'];

  if (!email || !password) {
    console.warn('[bootstrap] PLATFORM_ADMIN_EMAIL or PLATFORM_ADMIN_PASSWORD not set — skipping admin bootstrap');
    return;
  }

  let admin = await prisma.platformAdmin.findUnique({ where: { email } });
  if (!admin) {
    // Do not create the configured bootstrap account alongside admins that
    // were created intentionally through the platform access UI.
    if (await prisma.platformAdmin.count() > 0) return;

    const passwordHash = await bcrypt.hash(password, 12);
    admin = await prisma.platformAdmin.create({
      data: {
        email,
        passwordHash,
        name: 'Platform Admin',
        isActive: true,
        cmsRole: 'OWNER',
      },
    });
  }

  // Seeded or previously-created bootstrap admins can predate platform RBAC
  // assignment. Repair only unassigned accounts so custom role grants remain
  // untouched.
  if (await prisma.platformRoleAssignment.count({ where: { adminId: admin.id } }) > 0) return;

  const roleId = admin.cmsRole === 'OWNER' ? 'platform-owner' : 'platform-administrator';
  const role = await prisma.platformRole.findUnique({ where: { id: roleId } });
  if (!role) throw new Error(`[bootstrap] ${roleId} role is missing; apply master database migrations first`);
  await prisma.platformRoleAssignment.create({
    data: { adminId: admin.id, roleId: role.id, assignedById: admin.id },
  });

  console.log(`[bootstrap] Platform role ${role.name} assigned to ${email}`);
}
