import { Router } from 'express';
import type { Request, Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { authenticateToken, requireAdmin } from '../middleware/auth';

const router = Router();

function getDb(req: Request): PrismaClient {
  return req.db as PrismaClient;
}

// GET /api/roles — list all roles with their permission keys
router.get('/', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const roles = await getDb(req).role.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        permissions: {
          include: { permission: { select: { id: true, key: true, label: true, group: true } } },
        },
        _count: { select: { users: true } },
      },
    });

    const data = roles.map((r) => ({
      id: r.id,
      name: r.name,
      label: r.label,
      isSystem: r.isSystem,
      userCount: r._count.users,
      permissions: r.permissions.map((rp) => rp.permission),
    }));

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Failed to fetch roles' });
  }
});

// GET /api/roles/permissions — list all available permissions grouped
router.get('/permissions', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const permissions = await getDb(req).permission.findMany({ orderBy: [{ group: 'asc' }, { label: 'asc' }] });
    res.json({ success: true, data: permissions });
  } catch (error) {
    res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Failed to fetch permissions' });
  }
});

// POST /api/roles — create a new role (admin only)
router.post('/', authenticateToken, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, label, permissionIds = [] } = req.body as {
      name: string;
      label: string;
      permissionIds: string[];
    };

    if (!name || !label) {
      res.status(400).json({ success: false, message: 'name and label are required' });
      return;
    }

    const normalized = name.trim().toUpperCase().replace(/\s+/g, '_');

    const existing = await getDb(req).role.findUnique({ where: { name: normalized } });
    if (existing) {
      res.status(409).json({ success: false, message: 'A role with this name already exists' });
      return;
    }

    const role = await getDb(req).role.create({
      data: {
        name: normalized,
        label: label.trim(),
        isSystem: false,
        permissions: {
          create: permissionIds.map((permissionId: string) => ({ permissionId })),
        },
      },
      include: {
        permissions: {
          include: { permission: { select: { id: true, key: true, label: true, group: true } } },
        },
      },
    });

    res.status(201).json({
      success: true,
      message: 'Role created successfully',
      data: {
        id: role.id,
        name: role.name,
        label: role.label,
        isSystem: role.isSystem,
        userCount: 0,
        permissions: role.permissions.map((rp) => rp.permission),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Failed to create role' });
  }
});

// PUT /api/roles/:id — update label (system roles can rename label but not name)
router.put('/:id', authenticateToken, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params['id'] as string;
    const { label } = req.body as { label: string };

    if (!label) {
      res.status(400).json({ success: false, message: 'label is required' });
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const role = await getDb(req).role.update({
      where: { id },
      data: { label: label.trim() },
      include: {
        permissions: {
          include: { permission: { select: { id: true, key: true, label: true, group: true } } },
        },
        _count: { select: { users: true } },
      },
    }) as any;

    res.json({
      success: true,
      message: 'Role updated successfully',
      data: {
        id: role.id,
        name: role.name,
        label: role.label,
        isSystem: role.isSystem,
        userCount: role._count.users,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        permissions: role.permissions.map((rp: any) => rp.permission),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Failed to update role' });
  }
});

// PUT /api/roles/:id/permissions — replace full permission set for a role
router.put('/:id/permissions', authenticateToken, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params['id'] as string;
    const { permissionIds } = req.body as { permissionIds: string[] };

    if (!Array.isArray(permissionIds)) {
      res.status(400).json({ success: false, message: 'permissionIds must be an array' });
      return;
    }

    const db = getDb(req);

    // Replace atomically
    await db.$transaction([
      db.rolePermission.deleteMany({ where: { roleId: id } }),
      db.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({ roleId: id, permissionId })),
        skipDuplicates: true,
      }),
    ]);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updated = await db.role.findUnique({
      where: { id },
      include: {
        permissions: {
          include: { permission: { select: { id: true, key: true, label: true, group: true } } },
        },
        _count: { select: { users: true } },
      },
    }) as any;

    res.json({
      success: true,
      message: 'Permissions updated successfully',
      data: {
        id: updated.id,
        name: updated.name,
        label: updated.label,
        isSystem: updated.isSystem,
        userCount: updated._count.users,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        permissions: updated.permissions.map((rp: any) => rp.permission),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Failed to update permissions' });
  }
});

// DELETE /api/roles/:id — only non-system roles can be deleted
router.delete('/:id', authenticateToken, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params['id'] as string;
    const db = getDb(req);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const role = await db.role.findUnique({ where: { id }, select: { isSystem: true, _count: { select: { users: true } } } }) as any;
    if (!role) {
      res.status(404).json({ success: false, message: 'Role not found' });
      return;
    }
    if (role.isSystem) {
      res.status(403).json({ success: false, message: 'System roles cannot be deleted' });
      return;
    }
    if (role._count.users > 0) {
      res.status(409).json({ success: false, message: 'Cannot delete a role that is assigned to users. Reassign users first.' });
      return;
    }

    const positionCount = await db.position.count({ where: { roleId: id } });
    if (positionCount > 0) {
      res.status(409).json({ success: false, message: 'Cannot delete a role that is linked to positions. Unlink or reassign those positions first.' });
      return;
    }

    await db.role.delete({ where: { id } });
    res.json({ success: true, message: 'Role deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Failed to delete role' });
  }
});

export default router;
