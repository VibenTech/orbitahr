import jwt from 'jsonwebtoken';
import type { PrismaClient } from '@prisma/tenant-client';
import { SUPER_ADMIN_ROLE_NAME } from '@orbitahr/shared-types';

/** The registry's designated administrator, never an arbitrary active user. */
export async function findTenantAdministrator(db: PrismaClient, adminEmail: string) {
  return db.user.findFirst({
    where: { email: adminEmail.trim(), status: 'ACTIVE', deletedAt: null },
    select: {
      id: true, email: true, name: true, passwordHash: true,
      memberships: {
        where: { status: 'ACTIVE', deletedAt: null, workspace: { deletedAt: null } },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
        select: { workspaceId: true },
      },
    },
  });
}

export async function createTenantAdministrator(
  db: PrismaClient,
  input: { email: string; name: string; passwordHash: string },
) {
  return db.$transaction(async (tx) => {
    const workspace = await tx.workspace.findFirst({
      where: { deletedAt: null },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      select: { id: true },
    });
    const role = await tx.role.findFirst({
      where: { name: SUPER_ADMIN_ROLE_NAME, isSystem: true, workspaceId: null, deletedAt: null },
      select: { id: true },
    });
    if (!workspace || !role) throw new Error('Tenant administrator workspace or system role is missing');

    return tx.user.create({
      data: {
        ...input,
        status: 'ACTIVE',
        memberships: { create: { workspaceId: workspace.id, status: 'ACTIVE', isDefault: true } },
        roleAssignments: { create: { roleId: role.id } },
      },
      select: { id: true, email: true, name: true },
    });
  });
}

export async function resetTenantAdministratorPassword(db: PrismaClient, userId: string, passwordHash: string | null) {
  await db.$transaction([
    db.user.update({ where: { id: userId }, data: { passwordHash } }),
    db.session.deleteMany({ where: { userId } }),
    db.passwordResetToken.deleteMany({ where: { userId } }),
  ]);
}

/** Use the same workspace-scoped payload accepted by tenant-api authentication. */
export function issueTenantImpersonationToken(
  admin: { id: string; email: string; memberships: Array<{ workspaceId: string }> },
  tenantSlug: string,
  impersonator: string,
  secret: string,
): string {
  const workspaceId = admin.memberships[0]?.workspaceId;
  if (!workspaceId) throw new Error('Administrator has no active workspace membership');
  return jwt.sign({
    userId: admin.id,
    email: admin.email,
    workspaceId,
    tenantSlug,
    impersonatedBy: impersonator,
    isImpersonated: true,
  }, secret, { expiresIn: '15m' });
}
