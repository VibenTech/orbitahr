

import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { publicServerErrorMessage } from '../utils/publicError';
import { getDb } from '../utils/getDb';
import { GuardrailService } from '../services/guardrailService';
import { Prisma } from '@prisma/tenant-client';

const router = Router();


// GET /api/roles — list all roles with their permission keys (Admin only)
router.get('/', authenticateToken, requirePermission('roles:manage'), async (req: Request, res: Response): Promise<void> => {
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
    res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Failed to fetch roles') });
  }
});


// System permissions that must exist in every tenant DB so admins can assign them to positions/roles.
const SYSTEM_PERMISSIONS = [
  // 1. Employees
  { key: 'employees:view', label: 'View Employees', group: 'Employees' },
  { key: 'employees:create', label: 'Create Employee', group: 'Employees' },
  { key: 'employees:edit', label: 'Edit Employee', group: 'Employees' },
  { key: 'employees:delete', label: 'Delete Employee', group: 'Employees' },
  { key: 'manage_admin_users', label: 'Manage Admin Users', group: 'Employees' },

  // 2. Attendance
  { key: 'attendance:view_own', label: 'View Own Attendance', group: 'Attendance' },
  { key: 'attendance:view_team', label: 'View Team Attendance', group: 'Attendance' },
  { key: 'attendance:view_all', label: 'View All Attendance', group: 'Attendance' },
  { key: 'attendance:create', label: 'Record Attendance', group: 'Attendance' },
  { key: 'attendance:edit', label: 'Edit Attendance Records', group: 'Attendance' },
  { key: 'attendance:approve', label: 'Approve Attendance Dispute', group: 'Attendance' },

  // 3. Leave
  { key: 'leave:view_own', label: 'View Own Leave', group: 'Leave' },
  { key: 'leave:view_team', label: 'View Team Leave', group: 'Leave' },
  { key: 'leave:view_all', label: 'View All Leave', group: 'Leave' },
  { key: 'leave:create', label: 'Create Leave Request', group: 'Leave' },
  { key: 'leave:edit', label: 'Edit Leave Request', group: 'Leave' },
  { key: 'leave:approve', label: 'Approve Leave Request', group: 'Leave' },
  { key: 'leave:delete', label: 'Cancel/Delete Leave Record', group: 'Leave' },

  // 4. Payroll
  { key: 'payroll:view_own', label: 'View Own Payslip', group: 'Payroll' },
  { key: 'payroll:view_team', label: 'View Team Payroll Reports', group: 'Payroll' },
  { key: 'payroll:view_all', label: 'View All Payroll Statistics', group: 'Payroll' },
  { key: 'payroll:create', label: 'Initiate Payroll Run', group: 'Payroll' },
  { key: 'payroll:edit', label: 'Edit Salary & Allowances', group: 'Payroll' },
  { key: 'payroll:delete', label: 'Delete/Revert Payroll Run', group: 'Payroll' },
  { key: 'payroll:manage', label: 'Manage Payroll Settings', group: 'Payroll' },

  // 5. Jobs & Recruitment
  { key: 'jobs:view', label: 'View Jobs & Applications', group: 'Jobs' },
  { key: 'jobs:create', label: 'Create Job Postings', group: 'Jobs' },
  { key: 'jobs:edit', label: 'Edit Jobs & Applications', group: 'Jobs' },
  { key: 'jobs:delete', label: 'Delete Job Postings', group: 'Jobs' },
  { key: 'jobs:manage', label: 'Manage Recruitment Settings', group: 'Jobs' },

  // 6. Projects & Tasks
  { key: 'projects:view', label: 'View Projects & Tasks', group: 'Projects' },
  { key: 'projects:create', label: 'Create Projects', group: 'Projects' },
  { key: 'projects:edit', label: 'Edit Projects & Tasks', group: 'Projects' },
  { key: 'projects:delete', label: 'Delete Projects & Tasks', group: 'Projects' },
  { key: 'projects:manage', label: 'Manage Project Workspaces', group: 'Projects' },

  // 7. Assets
  { key: 'assets:view', label: 'View Assets', group: 'Assets' },
  { key: 'assets:create', label: 'Add Asset to Inventory', group: 'Assets' },
  { key: 'assets:edit', label: 'Assign & Edit Assets', group: 'Assets' },
  { key: 'assets:delete', label: 'Retire & Delete Assets', group: 'Assets' },
  { key: 'assets:manage', label: 'Manage Asset Categories', group: 'Assets' },

  // 8. Roles & Positions
  { key: 'roles:view', label: 'View Roles & Positions', group: 'Roles' },
  { key: 'roles:create', label: 'Create Custom Roles/Positions', group: 'Roles' },
  { key: 'roles:edit', label: 'Edit Roles & Positions', group: 'Roles' },
  { key: 'roles:delete', label: 'Delete Custom Roles/Positions', group: 'Roles' },
  { key: 'roles:manage', label: 'Manage System Security Settings', group: 'Roles' },

  // 9. General Settings
  { key: 'settings:manage', label: 'Manage Company Settings', group: 'Settings' },
  { key: 'team:view', label: 'View Team Directory', group: 'Team' },
] as const;

async function seedTenantPermissions(db: any) {
  // 1. Upsert all system permissions
  const createdPerms: Record<string, string> = {};
  for (const p of SYSTEM_PERMISSIONS) {
    const perm = await db.permission.upsert({
      where: { key: p.key },
      create: { key: p.key, label: p.label, group: p.group },
      update: { label: p.label, group: p.group },
    });
    createdPerms[p.key] = perm.id;
  }

  // Define what permissions default roles should have
  const rolePermissionsMap: Record<string, string[]> = {
    ADMIN: SYSTEM_PERMISSIONS.map((p) => p.key),
    HR: [
      'employees:view', 'employees:create', 'employees:edit', 'employees:delete',
      'attendance:view_own', 'attendance:view_all', 'attendance:create', 'attendance:edit', 'attendance:approve',
      'leave:view_own', 'leave:view_all', 'leave:create', 'leave:edit', 'leave:approve', 'leave:delete',
      'payroll:view_own', 'payroll:view_all', 'payroll:create', 'payroll:edit', 'payroll:delete', 'payroll:manage',
      'jobs:view', 'jobs:create', 'jobs:edit', 'jobs:delete', 'jobs:manage',
      'projects:view', 'projects:edit', 'projects:manage',
      'assets:view', 'assets:create', 'assets:edit', 'assets:delete', 'assets:manage',
      'roles:view', 'roles:manage', 'settings:manage', 'team:view',
    ],
    MANAGER: [
      'employees:view',
      'attendance:view_own', 'attendance:view_team', 'attendance:create', 'attendance:edit', 'attendance:approve',
      'leave:view_own', 'leave:view_team', 'leave:create', 'leave:edit', 'leave:approve',
      'payroll:view_own', 'payroll:view_team',
      'jobs:view',
      'projects:view', 'projects:create', 'projects:edit',
      'assets:view', 'team:view',
    ],
    EMPLOYEE: [
      'attendance:view_own', 'attendance:create',
      'leave:view_own', 'leave:create',
      'payroll:view_own',
      'projects:view', 'assets:view', 'team:view',
    ],
  };

  for (const [roleName, permKeys] of Object.entries(rolePermissionsMap)) {
    // Find the role in this tenant database
    const role = await db.role.findUnique({ where: { name: roleName } });
    if (!role) continue;

    // Get currently assigned permission IDs for this role
    const existingRolePerms = await db.rolePermission.findMany({
      where: { roleId: role.id },
      select: { permissionId: true },
    });
    const existingIds = new Set(existingRolePerms.map((rp: any) => rp.permissionId));

    // Find which permission IDs are missing
    const missingPermIds: string[] = [];
    for (const key of permKeys) {
      const id = createdPerms[key];
      if (id && !existingIds.has(id)) {
        missingPermIds.push(id);
      }
    }

    if (missingPermIds.length > 0) {
      await db.rolePermission.createMany({
        data: missingPermIds.map((permissionId) => ({
          roleId: role.id,
          permissionId,
        })),
      });
    }
  }
}

// GET /api/roles/permissions — list all available permissions grouped (Admin only)
router.get('/permissions', authenticateToken, requirePermission('roles:manage'), async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    // Run the dynamic seed/sync
    await seedTenantPermissions(db);
    const permissions = await db.permission.findMany({ orderBy: [{ group: 'asc' }, { label: 'asc' }] });
    res.json({ success: true, data: permissions });
  } catch (error) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Failed to fetch permissions') });
  }
});

// POST /api/roles — create a new role (admin only) — Swagger docs on GET /api/roles block above
router.post('/', authenticateToken, requirePermission('roles:manage'), async (req: Request, res: Response): Promise<void> => {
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

    const db = getDb(req);

    // Guardrail Check: Privilege Escalation
    const actor = {
      userId: req.user!.userId,
      role: req.user!.role,
      isSuperAdmin: req.user!.isSuperAdmin ?? false,
      permissions: req.user!.permissions ?? [],
    };
    const escalationCheck = await GuardrailService.checkPrivilegeEscalation(actor, permissionIds, [], db);
    if (!escalationCheck.allowed) {
      res.status(403).json({ success: false, message: escalationCheck.message });
      return;
    }

    const normalized = name.trim().toUpperCase().replace(/\s+/g, '_');

    const existing = await db.role.findUnique({ where: { name: normalized } });
    if (existing) {
      res.status(409).json({ success: false, message: 'A role with this name already exists' });
      return;
    }

    const role = await db.role.create({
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

    // Write to audit log
    const formatted = {
      id: role.id,
      name: role.name,
      label: role.label,
      isSystem: role.isSystem,
      permissions: role.permissions.map((rp) => rp.permission),
    };
    await db.permissionAuditLog.create({
      data: {
        actorUserId: actor.userId,
        action: 'CREATE_ROLE',
        targetType: 'ROLE',
        targetId: role.id,
        before: Prisma.JsonNull,
        after: formatted as any,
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
    res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Failed to create role') });
  }
});


// PUT /api/roles/:id — update label (system roles can rename label but not name)
router.put('/:id', authenticateToken, requirePermission('roles:manage'), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params['id'] as string;
    const { label, version } = req.body as { label: string; version?: number };

    if (!label) {
      res.status(400).json({ success: false, message: 'label is required' });
      return;
    }

    const db = getDb(req);

    // Guardrail Check: System roles are read-only
    const mutationCheck = await GuardrailService.checkRoleMutation(id, 'UPDATE', null, db);
    if (!mutationCheck.allowed) {
      res.status(403).json({ success: false, message: mutationCheck.message });
      return;
    }

    const existing = await db.role.findUnique({ where: { id }, select: { version: true, label: true } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Role not found' });
      return;
    }

    if (version !== undefined && existing.version !== version) {
      res.status(409).json({ success: false, message: 'Conflict: Role was modified by another user' });
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const role = await db.role.update({
      where: { id },
      data: {
        label: label.trim(),
        version: { increment: 1 }
      },
      include: {
        permissions: {
          include: { permission: { select: { id: true, key: true, label: true, group: true } } },
        },
        _count: { select: { users: true } },
      },
    }) as any;

    // Write to audit log
    await db.permissionAuditLog.create({
      data: {
        actorUserId: req.user!.userId,
        action: 'UPDATE_ROLE',
        targetType: 'ROLE',
        targetId: id,
        before: { label: existing.label } as any,
        after: { label: role.label } as any,
      },
    });

    res.json({
      success: true,
      message: 'Role updated successfully',
      data: {
        id: role.id,
        name: role.name,
        label: role.label,
        isSystem: role.isSystem,
        version: role.version,
        userCount: role._count.users,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        permissions: role.permissions.map((rp: any) => rp.permission),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Failed to update role') });
  }
});


// PUT /api/roles/:id/permissions — replace full permission set for a role
router.put('/:id/permissions', authenticateToken, requirePermission('roles:manage'), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params['id'] as string;
    const { permissionIds } = req.body as { permissionIds: string[] };

    if (!Array.isArray(permissionIds)) {
      res.status(400).json({ success: false, message: 'permissionIds must be an array' });
      return;
    }

    const db = getDb(req);

    // Guardrail Check: System roles are read-only
    const mutationCheck = await GuardrailService.checkRoleMutation(id, 'UPDATE', null, db);
    if (!mutationCheck.allowed) {
      res.status(403).json({ success: false, message: mutationCheck.message });
      return;
    }

    // Guardrail Check: Privilege Escalation
    const actor = {
      userId: req.user!.userId,
      role: req.user!.role,
      isSuperAdmin: req.user!.isSuperAdmin ?? false,
      permissions: req.user!.permissions ?? [],
    };
    const escalationCheck = await GuardrailService.checkPrivilegeEscalation(actor, permissionIds, [], db);
    if (!escalationCheck.allowed) {
      res.status(403).json({ success: false, message: escalationCheck.message });
      return;
    }

    const beforeState = await db.rolePermission.findMany({
      where: { roleId: id },
      select: { permissionId: true },
    });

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

    // Write to audit log
    await db.permissionAuditLog.create({
      data: {
        actorUserId: actor.userId,
        action: 'UPDATE_ROLE_PERMISSIONS',
        targetType: 'ROLE',
        targetId: id,
        before: { permissionIds: beforeState.map(p => p.permissionId) } as any,
        after: { permissionIds } as any,
      },
    });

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
    res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Failed to update permissions') });
  }
});

// DELETE /api/roles/:id — only non-system roles can be deleted — Swagger docs on PUT /:id block above
router.delete('/:id', authenticateToken, requirePermission('roles:manage'), async (req: Request, res: Response): Promise<void> => {
  try {
    const id = req.params['id'] as string;
    const db = getDb(req);

    // Guardrail Check: System roles cannot be deleted
    const mutationCheck = await GuardrailService.checkRoleMutation(id, 'DELETE', null, db);
    if (!mutationCheck.allowed) {
      res.status(403).json({ success: false, message: mutationCheck.message });
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const role = await db.role.findUnique({ where: { id }, select: { name: true, label: true, isSystem: true, _count: { select: { users: true } } } }) as any;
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

    const beforeState = {
      id,
      name: role.name,
      label: role.label,
    };

    await db.role.delete({ where: { id } });

    // Write to audit log
    await db.permissionAuditLog.create({
      data: {
        actorUserId: req.user!.userId,
        action: 'DELETE_ROLE',
        targetType: 'ROLE',
        targetId: id,
        before: beforeState as any,
        after: Prisma.JsonNull,
      },
    });
    res.json({ success: true, message: 'Role deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Failed to delete role') });
  }
});

export default router;
