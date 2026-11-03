import { Router, type Request, type Response, type NextFunction } from 'express';
import { masterPrisma } from '../db';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { requirePlatformPermission } from '../middleware/requirePlatformPermission';
import { platformFail, platformOk } from '../utils/platformJson';
import { PLATFORM_PERMISSION_CATALOG } from '../services/platformPermissions';
import { normalizePlatformPermissions, recordPlatformAccessChange } from '../services/platformAccess';

const router = Router();
router.use(requirePlatformAuth, requirePlatformPermission('platform_access.manage'));

class AccessError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function actorId(req: Request): string {
  const id = req.platformAdmin?.adminId;
  if (!id) throw new AccessError(401, 'Authentication required');
  return id;
}

function handleAccessError(res: Response, error: unknown) {
  if (error instanceof AccessError) return platformFail(res, error.status, error.message);
  if ((error as { code?: string })?.code === 'P2002') return platformFail(res, 409, 'A platform role with that name already exists');
  return null;
}

router.get('/catalog', (_req: Request, res: Response) => platformOk(res, PLATFORM_PERMISSION_CATALOG));

router.get('/roles', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const roles = await masterPrisma.platformRole.findMany({
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { admins: true } } },
    });
    platformOk(res, roles.map(({ _count, ...role }) => ({ ...role, assignedCount: _count.admins })));
  } catch (error) { next(error); }
});

router.post('/roles', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = actorId(req);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const permissionKeys = normalizePlatformPermissions(req.body?.permissionKeys);
    if (name.length < 2 || name.length > 80) return platformFail(res, 400, 'Role name must be between 2 and 80 characters');
    if (permissionKeys === null) return platformFail(res, 400, 'Role contains unknown or invalid permissions');
    const role = await masterPrisma.$transaction(async (tx) => {
      const created = await tx.platformRole.create({ data: { name, description: description || null, permissionKeys } });
      await recordPlatformAccessChange(tx, actor, `role:${created.id}`, 'role.created', { name, permissionKeys });
      return created;
    });
    platformOk(res, role, 201);
  } catch (error) {
    const handled = handleAccessError(res, error); if (!handled) next(error);
  }
});

router.put('/roles/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = actorId(req);
    const existing = await masterPrisma.platformRole.findUnique({ where: { id: req.params['id'] } });
    if (!existing) return platformFail(res, 404, 'Platform role not found');
    if (existing.isSystem) return platformFail(res, 403, 'System platform roles cannot be edited');
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const permissionKeys = normalizePlatformPermissions(req.body?.permissionKeys);
    if (name.length < 2 || name.length > 80) return platformFail(res, 400, 'Role name must be between 2 and 80 characters');
    if (permissionKeys === null) return platformFail(res, 400, 'Role contains unknown or invalid permissions');
    const role = await masterPrisma.$transaction(async (tx) => {
      const updated = await tx.platformRole.update({ where: { id: existing.id }, data: { name, description: description || null, permissionKeys } });
      await recordPlatformAccessChange(tx, actor, `role:${updated.id}`, 'role.updated', { name, permissionKeys });
      return updated;
    });
    platformOk(res, role);
  } catch (error) {
    const handled = handleAccessError(res, error); if (!handled) next(error);
  }
});

router.delete('/roles/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = actorId(req);
    const role = await masterPrisma.platformRole.findUnique({ where: { id: req.params['id'] } });
    if (!role) return platformFail(res, 404, 'Platform role not found');
    if (role.isSystem) return platformFail(res, 403, 'System platform roles cannot be deleted');
    const assigned = await masterPrisma.platformRoleAssignment.count({ where: { roleId: role.id } });
    if (assigned > 0) return platformFail(res, 409, 'Unassign this role from all admins before deleting it');
    await masterPrisma.$transaction(async (tx) => {
      await tx.platformRole.delete({ where: { id: role.id } });
      await recordPlatformAccessChange(tx, actor, `role:${role.id}`, 'role.deleted', { name: role.name });
    });
    platformOk(res, { deleted: true });
  } catch (error) { next(error); }
});

router.get('/admins', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const admins = await masterPrisma.platformAdmin.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: {
        id: true, email: true, name: true, cmsRole: true, isActive: true, lastLoginAt: true,
        platformRoles: { select: { role: { select: { id: true, name: true } } } },
      },
    });
    platformOk(res, admins.map(({ platformRoles, ...admin }) => ({ ...admin, roles: platformRoles.map(({ role }) => role) })));
  } catch (error) { next(error); }
});

router.put('/admins/:id/roles', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const actor = actorId(req);
    const adminId = req.params['id'];
    const roleIds = req.body?.roleIds;
    if (!Array.isArray(roleIds) || roleIds.some((id: unknown) => typeof id !== 'string')) {
      return platformFail(res, 400, 'roleIds must be an array of platform role ids');
    }
    const uniqueRoleIds = [...new Set(roleIds as string[])];
    const result = await masterPrisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(821303)`;
      const admin = await tx.platformAdmin.findUnique({ where: { id: adminId }, select: { id: true, isActive: true, cmsRole: true } });
      if (!admin) throw new AccessError(404, 'Platform admin not found');
      const roles = await tx.platformRole.findMany({ where: { id: { in: uniqueRoleIds } }, select: { id: true, name: true } });
      if (roles.length !== uniqueRoleIds.length) throw new AccessError(400, 'One or more platform roles do not exist');
      const rolesWithAccessManagement = await tx.platformRole.count({ where: { id: { in: uniqueRoleIds }, permissionKeys: { has: 'platform_access.manage' } } });
      if (admin.cmsRole !== 'OWNER' && rolesWithAccessManagement > 0) throw new AccessError(400, 'Only CMS Owners can receive platform access management permission');
      const ownerRole = await tx.platformRole.findUnique({ where: { id: 'platform-owner' }, select: { id: true } });
      const currentlyActiveOwners = ownerRole ? await tx.platformRoleAssignment.count({
        where: { roleId: ownerRole.id, admin: { isActive: true, id: { not: adminId } } },
      }) : 0;
      if (admin.isActive && !uniqueRoleIds.includes(ownerRole?.id ?? '') && currentlyActiveOwners === 0) {
        throw new AccessError(409, 'Keep at least one active Platform Owner');
      }
      await tx.platformRoleAssignment.deleteMany({ where: { adminId } });
      if (uniqueRoleIds.length) await tx.platformRoleAssignment.createMany({
        data: uniqueRoleIds.map((roleId) => ({ adminId, roleId, assignedById: actor })),
      });
      await recordPlatformAccessChange(tx, actor, `admin:${adminId}`, 'admin.roles.updated', { roleIds: uniqueRoleIds }, adminId);
      return roles;
    });
    platformOk(res, { adminId, roles: result });
  } catch (error) {
    const handled = handleAccessError(res, error); if (!handled) next(error);
  }
});

export default router;
