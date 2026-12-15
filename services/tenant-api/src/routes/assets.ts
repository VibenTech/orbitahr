import type { PrismaClient } from '@prisma/tenant-client';
import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb, getTenantSlug } from '../utils/getDb';
import { calendarDay, getWorkspaceTimezone } from '../utils/workspaceTime';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { resolveWidestScope, type PermissionScope } from '../utils/permissionScope';
import { getFieldRule, expandFieldRule, filterFields, disallowedWriteFields, canSeeField } from '../utils/fieldAccess';
import { loadModulePolicy } from '../utils/fieldPolicyLoader';
import { emailService } from '../services/emailService';
import { isEmailNotificationEnabled } from '../services/emailPreferences';

const router = Router();
router.use(authenticateToken);

const VALID_STATUS = ['AVAILABLE', 'ASSIGNED', 'IN_REPAIR', 'RETIRED'];
const VALID_CONDITION = ['NEW', 'EXCELLENT', 'GOOD', 'FAIR', 'POOR'];

const CATEGORY_NAMES: Record<string, string> = {
  it: 'IT Equipment', furniture: 'Furniture', vehicle: 'Vehicle', equipment: 'Equipment', other: 'Other',
};

const employeeSelect = {
  id: true, firstName: true, lastName: true, avatarUrl: true,
  email: true,
  department: { select: { name: true } },
};

function toDateStr(d: any) { return d?.toISOString?.()?.slice(0, 10) ?? (typeof d === 'string' ? d.slice(0, 10) : null); }
function toIso(d: any) { return d?.toISOString?.() ?? d ?? null; }

function transformAsset(row: any) {
  const assignedName = row.assignedTo ? `${row.assignedTo.firstName} ${row.assignedTo.lastName}` : null;
  return {
    id: row.id,
    assetTag: row.tag, tag: row.tag,
    name: row.name,
    category: row.category?.code ?? 'other',
    categoryId: row.categoryId,
    categoryName: row.category?.name ?? null,
    serialNumber: row.serial, serial: row.serial,
    condition: (row.condition ?? 'GOOD').toUpperCase(),
    status: row.status,
    assignedToId: row.assignedToEmployeeId,
    assignedTo: assignedName,
    assignedEmployee: row.assignedTo
      ? { id: row.assignedTo.id, firstName: row.assignedTo.firstName, lastName: row.assignedTo.lastName, avatarUrl: row.assignedTo.avatarUrl, department: row.assignedTo.department?.name ?? null }
      : null,
    assignedAt: toIso(row.assignedAt),
    expectedReturnDate: toDateStr(row.expectedReturnDate),
    location: row.location,
    purchasePrice: row.purchaseCost, purchaseCost: row.purchaseCost,
    currentValue: row.value, value: row.value,
    purchaseDate: toDateStr(row.purchaseDate),
    vendor: row.vendor,
    notes: row.notes,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
    deletedAt: toIso(row.deletedAt),
  };
}

const assetInclude = {
  category: { select: { id: true, code: true, name: true } },
  assignedTo: { select: employeeSelect },
};

/* ────────────────────────────────────────────────────────────────────
   Row-scope + field-policy enforcement (Phase 7 parity for the live
   route). Mirrors the pattern used by attendanceController.ts /
   employeeController.ts (own/team/all row scope via resolveWidestScope)
   and the field-level enforcement primitives in utils/fieldAccess.ts,
   keyed off the shared registry in utils/fieldPolicyMaps.ts so the wire
   keys stay in one place instead of duplicated per controller.
──────────────────────────────────────────────────────────────────── */

interface AssetViewer {
  employeeId: string | null;
  departmentId: string | null;
  scope: PermissionScope;
}

async function viewerFor(req: Request, action: string): Promise<AssetViewer> {
  const user = req.user!;
  if (user.isSuperAdmin) return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: 'all' };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'asset', action, getDb(req));
  return { employeeId: user.employeeId ?? null, departmentId: user.departmentId ?? null, scope: scope ?? 'own' };
}

/** Prisma `where` fragment narrowing an Asset (or a relation to one) query
 *  to what `viewer`'s scope may see. 'own' = assigned to them; 'team' /
 *  'department' = assigned to them or someone under their management. */
function scopeWhere(viewer: AssetViewer): Record<string, any> {
  if (viewer.scope === 'own') return { assignedToEmployeeId: viewer.employeeId ?? '__none__' };
  if (viewer.scope === 'team') {
    return { assignedTo: { OR: [{ id: viewer.employeeId ?? '__none__' }, { managerId: viewer.employeeId ?? '__none__' }] } };
  }
  if (viewer.scope === 'department') {
    return { assignedTo: { OR: [{ id: viewer.employeeId ?? '__none__' }, { departmentId: viewer.departmentId ?? '__none__' }] } };
  }
  return {};
}

/** Write guard for assign/unassign/update/delete: own/team/department-scope
 *  holders may only touch assets whose holder (`targetEmployeeId`) falls
 *  within their scope. An unassigned asset (`targetEmployeeId` null) has no
 *  owner to match against, so it requires 'all' scope. */
async function assertWriteScope(
  req: Request,
  action: string,
  targetEmployeeId: string | null | undefined,
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const user = req.user!;
  if (user.isSuperAdmin) return { ok: true };
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'asset', action, getDb(req));
  if (!scope) return { ok: false, status: 403, message: 'Insufficient permissions' };
  if (scope === 'all') return { ok: true };
  if (targetEmployeeId && targetEmployeeId === user.employeeId) return { ok: true };
  if (targetEmployeeId && (scope === 'team' || scope === 'department')) {
    const target = await getDb(req).employee.findFirst({ where: { id: targetEmployeeId, workspaceId: user.workspaceId! }, select: { managerId: true, departmentId: true } });
    if (scope === 'team' && target?.managerId === user.employeeId) return { ok: true };
    if (scope === 'department' && target?.departmentId && target.departmentId === user.departmentId) return { ok: true };
  }
  return { ok: false, status: 403, message: 'Access denied: asset out of scope' };
}

/** Structural/relational keys the field picker doesn't govern — always kept
 *  on reads so restricting a catalog field can't break the table's chrome or
 *  the assign/status flows. */
const ASSET_READ_ALWAYS_KEEP = [
  'id', 'tag', 'assetTag', 'status', 'categoryId', 'categoryName',
  'assignedToId', 'assignedTo', 'assignedEmployee',
  'expectedReturnDate', 'purchaseDate', 'notes',
  'createdAt', 'updatedAt', 'deletedAt',
];
const ASSET_WRITE_ALWAYS_ALLOW = ['status', 'notes', 'purchaseDate', 'tag', 'assetTag'];

/** Find or create an AssetCategory by lowercase code. */
async function ensureCategory(db: any, code: string): Promise<string> {
  const normalized = (code || 'other').toLowerCase();
  let cat = await db.assetCategory.findFirst({ where: { code: normalized } });
  if (!cat) {
    cat = await db.assetCategory.create({
      data: { code: normalized, name: CATEGORY_NAMES[normalized] ?? (normalized.charAt(0).toUpperCase() + normalized.slice(1)) },
    });
  }
  return cat.id;
}

/** Generate next AST-NNNNN tag for a workspace. */
async function generateTag(db: any, workspaceId: string): Promise<string> {
  const last = await db.asset.findFirst({
    where: { workspaceId, tag: { startsWith: 'AST-' } },
    orderBy: { tag: 'desc' },
    select: { tag: true },
  });
  let next = 1;
  if (last?.tag) { const m = last.tag.match(/^AST-(\d+)$/); if (m) next = parseInt(m[1], 10) + 1; }
  return `AST-${String(next).padStart(4, '0')}`;
}

async function logHistory(db: any, workspaceId: string, assetId: string, action: string, extra: Record<string, any> = {}) {
  try {
    await db.assetHistory.create({ data: { workspaceId, assetId, action, ...extra } });
  } catch { /* non-fatal */ }
}

// ── GET /api/assets — flat list ──────────────────────────────────────────────
router.get(
  '/',
  requirePermission('asset:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const viewer = await viewerFor(req, 'view');
      const { status, category } = req.query as Record<string, string | undefined>;
      const where: any = { workspaceId: req.user!.workspaceId!, deletedAt: null, ...scopeWhere(viewer) };
      if (status) where.status = status.toUpperCase();
      if (category) where.category = { code: category.toLowerCase() };
      const rows = await (db as any).asset.findMany({ where, orderBy: { tag: 'asc' }, include: assetInclude });
      const { read: readMap } = await loadModulePolicy(getTenantSlug(req), 'asset', db);
      const rule = expandFieldRule(getFieldRule(req, 'asset', 'view'), readMap);
      res.json(successResponse(filterFields(rows.map(transformAsset), rule, ASSET_READ_ALWAYS_KEEP), 'Assets'));
    } catch (err) {
      logApiError(req, 'assets.GET_list', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── GET /api/assets/stats ────────────────────────────────────────────────────
router.get(
  '/stats',
  requirePermission('asset:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const viewer = await viewerFor(req, 'view');
      const where = { workspaceId: req.user!.workspaceId!, deletedAt: null, ...scopeWhere(viewer) };
      const [total, byStatus, valueAgg] = await Promise.all([
        (db as any).asset.count({ where }),
        (db as any).asset.groupBy({ by: ['status'], where, _count: { id: true } }),
        (db as any).asset.aggregate({ where, _sum: { value: true, purchaseCost: true } }),
      ]);
      const map: Record<string, number> = {};
      for (const r of byStatus as any[]) map[r.status] = r._count.id;
      const rule = getFieldRule(req, 'asset', 'view');
      res.json(successResponse({
        total,
        available: map['AVAILABLE'] ?? 0,
        assigned: map['ASSIGNED'] ?? 0,
        inRepair: map['IN_REPAIR'] ?? 0,
        retired: map['RETIRED'] ?? 0,
        ...(canSeeField(rule, 'value') ? { totalValue: valueAgg._sum?.value ?? 0 } : {}),
        ...(canSeeField(rule, 'purchase_cost') ? { totalPurchaseCost: valueAgg._sum?.purchaseCost ?? 0 } : {}),
      }, 'Asset stats'));
    } catch (err) {
      logApiError(req, 'assets.GET_stats', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── GET /api/assets/categories ───────────────────────────────────────────────
router.get(
  '/categories',
  requirePermission('asset:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const rows = await (db as any).assetCategory.findMany({
        where: { deletedAt: null },
        orderBy: { sortOrder: 'asc' },
        include: { _count: { select: { assets: true } } },
      });
      res.json(successResponse(rows.map((c: any) => ({ id: c.id, code: c.code, name: c.name, count: c._count?.assets ?? 0 })), 'Categories'));
    } catch (err) {
      logApiError(req, 'assets.GET_categories', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── GET /api/assets/assignments — currently-assigned assets ──────────────────
router.get(
  '/assignments',
  requirePermission('asset:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const viewer = await viewerFor(req, 'view');
      const rows = await (db as any).asset.findMany({
        where: { workspaceId: req.user!.workspaceId!, deletedAt: null, status: 'ASSIGNED', assignedToEmployeeId: { not: null }, ...scopeWhere(viewer) },
        orderBy: { assignedAt: 'desc' },
        include: assetInclude,
      });
      const data = rows.map((r: any) => {
        const a = transformAsset(r);
        return {
          id: a.id,
          assetId: a.id,
          asset: a.name,
          tag: a.assetTag,
          category: a.category,
          employee: a.assignedTo,
          employeeId: a.assignedToId,
          employeeAvatar: a.assignedEmployee?.avatarUrl ?? null,
          department: a.assignedEmployee?.department ?? null,
          assignedAt: a.assignedAt,
          expectedReturn: a.expectedReturnDate,
          condition: a.condition,
        };
      });
      res.json(successResponse(data, 'Assignments'));
    } catch (err) {
      logApiError(req, 'assets.GET_assignments', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── Maintenance ──────────────────────────────────────────────────────────────
function transformMaintenance(row: any) {
  return {
    id: row.id,
    assetId: row.assetId,
    asset: row.asset?.name ?? null,
    tag: row.asset?.tag ?? null,
    type: row.type,
    status: row.status,
    scheduledDate: toDateStr(row.scheduledDate),
    scheduled: toDateStr(row.scheduledDate),
    completedDate: toDateStr(row.completedDate),
    cost: row.cost,
    vendor: row.vendor,
    notes: row.notes,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

// ── POST /api/assets/bulk ───────────────────────────────────────────────────
router.post(
  '/bulk',
  requirePermission('asset:delete'),
  body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const ids: string[] = req.body.ids;
      let count = 0;
      for (const id of ids) {
        const existing = await (db as any).asset.findFirst({ where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null } });
        if (!existing) continue;
        const writeScope = await assertWriteScope(req, 'delete', existing.assignedToEmployeeId);
        if (!writeScope.ok) continue;
        await (db as any).asset.update({ where: { id }, data: { deletedAt: new Date() } });
        count++;
      }
      res.json(successResponse({ count }, `${count} asset(s) deleted`));
    } catch (err) {
      logApiError(req, 'assets.POST_bulk', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── Maintenance ──────────────────────────────────────────────────────────────
// GET /api/assets/maintenance
router.get(
  '/maintenance',
  requirePermission('asset:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const viewer = await viewerFor(req, 'view');
      const assetScope = scopeWhere(viewer);
      const rows = await (db as any).assetMaintenance.findMany({
        where: { deletedAt: null, asset: { workspaceId: req.user!.workspaceId!, ...assetScope } },
        orderBy: { scheduledDate: 'asc' },
        include: { asset: { select: { name: true, tag: true } } },
      });
      res.json(successResponse(rows.map(transformMaintenance), 'Maintenance'));
    } catch (err) {
      logApiError(req, 'assets.GET_maintenance', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// POST /api/assets/maintenance
router.post(
  '/maintenance',
  requirePermission('asset:edit'),
  body('assetId').notEmpty().withMessage('Choose an asset'),
  body('type').optional().isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const { assetId, type = 'Repair', status = 'Scheduled', scheduledDate, completedDate, cost = 0, vendor, notes } = req.body;

      const asset = await (db as any).asset.findFirst({ where: { id: assetId, workspaceId, deletedAt: null }, select: { id: true, assignedToEmployeeId: true } });
      if (!asset) { res.status(404).json(errorResponse('Asset not found')); return; }

      const writeScope = await assertWriteScope(req, 'edit', asset.assignedToEmployeeId);
      if (!writeScope.ok) { res.status(writeScope.status).json(errorResponse(writeScope.message)); return; }

      const row = await (db as any).assetMaintenance.create({
        data: {
          workspaceId, assetId, type, status,
          scheduledDate: scheduledDate ? new Date(scheduledDate) : null,
          completedDate: completedDate ? new Date(completedDate) : null,
          cost: cost != null ? Math.round(Number(cost)) : 0,
          vendor: vendor ?? null, notes: notes ?? null,
        },
        include: { asset: { select: { name: true, tag: true } } },
      });
      if (isRepairUnderWay(type, status)) await markInRepair(db, workspaceId, assetId, req.user!.employeeId ?? null);
      res.status(201).json(successResponse(transformMaintenance(row), 'Maintenance scheduled'));
    } catch (err) {
      logApiError(req, 'assets.POST_maintenance', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

function isRepairUnderWay(type: unknown, status: unknown): boolean {
  return String(type).toUpperCase() === 'REPAIR' && status === 'In Progress';
}

/** Takes the asset out of circulation while it is being repaired; a retired one stays retired. */
async function markInRepair(db: PrismaClient, workspaceId: string, assetId: string, byEmployeeId: string | null): Promise<void> {
  const { count } = await db.asset.updateMany({
    where: { id: assetId, workspaceId, status: { in: ['AVAILABLE', 'ASSIGNED'] } },
    data: { status: 'IN_REPAIR' },
  });
  if (count > 0) await logHistory(db, workspaceId, assetId, 'MAINTENANCE', { newStatus: 'IN_REPAIR', byEmployeeId, notes: 'Maintenance: Repair' });
}

// PATCH/PUT /api/assets/maintenance/:id
const updateMaintenance = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const id = String(req.params['id']);
    const existing = await (db as any).assetMaintenance.findFirst({
      where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null },
      include: { asset: { select: { assignedToEmployeeId: true } } },
    });
    if (!existing) { res.status(404).json(errorResponse('Maintenance not found')); return; }

    const writeScope = await assertWriteScope(req, 'edit', existing.asset?.assignedToEmployeeId);
    if (!writeScope.ok) { res.status(writeScope.status).json(errorResponse(writeScope.message)); return; }

    const { type, status, scheduledDate, completedDate, cost, vendor, notes } = req.body;
    const data: any = {};
    if (type !== undefined) data.type = type;
    if (status !== undefined) data.status = status;
    if (scheduledDate !== undefined) data.scheduledDate = scheduledDate ? new Date(scheduledDate) : null;
    if (completedDate !== undefined) data.completedDate = completedDate ? new Date(completedDate) : null;
    if (cost !== undefined) data.cost = Math.round(Number(cost));
    if (vendor !== undefined) data.vendor = vendor;
    if (notes !== undefined) data.notes = notes;
    // Completing a repair returns the asset to AVAILABLE (if it was in repair)
    if (status === 'Completed') {
      data.completedDate = data.completedDate ?? new Date();
      const asset = await (db as any).asset.findFirst({ where: { id: existing.assetId, workspaceId: req.user!.workspaceId! }, select: { status: true, assignedToEmployeeId: true } });
      if (asset?.status === 'IN_REPAIR') {
        const back = asset.assignedToEmployeeId ? 'ASSIGNED' : 'AVAILABLE';
        await (db as any).asset.update({ where: { id: existing.assetId }, data: { status: back } });
      }
    }
    if (isRepairUnderWay(data.type ?? existing.type, status)) {
      await markInRepair(db, req.user!.workspaceId!, existing.assetId, req.user!.employeeId ?? null);
    }
    const row = await (db as any).assetMaintenance.update({
      where: { id }, data, include: { asset: { select: { name: true, tag: true } } },
    });
    res.json(successResponse(transformMaintenance(row), 'Maintenance updated'));
  } catch (err) {
    logApiError(req, 'assets.UPDATE_maintenance', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
};
router.patch('/maintenance/:id', requirePermission('asset:edit'), param('id').notEmpty(), validateRequest, updateMaintenance);
router.put('/maintenance/:id', requirePermission('asset:edit'), param('id').notEmpty(), validateRequest, updateMaintenance);

// DELETE /api/assets/maintenance/:id
router.delete(
  '/maintenance/:id',
  requirePermission('asset:edit'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).assetMaintenance.findFirst({
        where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null },
        include: { asset: { select: { assignedToEmployeeId: true } } },
      });
      if (!existing) { res.status(404).json(errorResponse('Maintenance not found')); return; }
      const writeScope = await assertWriteScope(req, 'edit', existing.asset?.assignedToEmployeeId);
      if (!writeScope.ok) { res.status(writeScope.status).json(errorResponse(writeScope.message)); return; }
      await (db as any).assetMaintenance.update({ where: { id }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Maintenance deleted'));
    } catch (err) {
      logApiError(req, 'assets.DELETE_maintenance', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── GET /api/assets/:id ──────────────────────────────────────────────────────
router.get(
  '/:id',
  requirePermission('asset:view'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const viewer = await viewerFor(req, 'view');
      const row = await (db as any).asset.findFirst({ where: { id: String(req.params['id']), workspaceId: req.user!.workspaceId!, deletedAt: null, ...scopeWhere(viewer) }, include: assetInclude });
      if (!row) { res.status(404).json(errorResponse('Asset not found')); return; }
      const { read: readMap } = await loadModulePolicy(getTenantSlug(req), 'asset', db);
      const rule = expandFieldRule(getFieldRule(req, 'asset', 'view'), readMap);
      res.json(successResponse(filterFields(transformAsset(row), rule, ASSET_READ_ALWAYS_KEEP), 'Asset'));
    } catch (err) {
      logApiError(req, 'assets.GET_one', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── GET /api/assets/:id/history ──────────────────────────────────────────────
router.get(
  '/:id/history',
  requirePermission('asset:view'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const viewer = await viewerFor(req, 'view');
      const assetId = String(req.params['id']);
      const owned = await (db as any).asset.findFirst({ where: { id: assetId, workspaceId: req.user!.workspaceId!, deletedAt: null, ...scopeWhere(viewer) }, select: { id: true } });
      if (!owned) { res.status(404).json(errorResponse('Asset not found')); return; }
      const rows = await (db as any).assetHistory.findMany({ where: { assetId }, orderBy: { createdAt: 'desc' }, take: 100 });
      // Resolve employee names
      const empIds = [...new Set(rows.flatMap((r: any) => [r.employeeId, r.byEmployeeId]).filter(Boolean))] as string[];
      const emps = empIds.length ? await (db as any).employee.findMany({ where: { id: { in: empIds } }, select: { id: true, firstName: true, lastName: true } }) : [];
      const nameMap = new Map(emps.map((e: any) => [e.id, `${e.firstName} ${e.lastName}`]));
      const data = rows.map((r: any) => ({
        id: r.id, action: r.action,
        employee: r.employeeId ? nameMap.get(r.employeeId) ?? null : null,
        by: r.byEmployeeId ? nameMap.get(r.byEmployeeId) ?? null : null,
        previousStatus: r.previousStatus, newStatus: r.newStatus,
        condition: r.condition, notes: r.notes, createdAt: toIso(r.createdAt),
      }));
      res.json(successResponse(data, 'Asset history'));
    } catch (err) {
      logApiError(req, 'assets.GET_history', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── POST /api/assets/:id/duplicate ───────────────────────────────────────────
router.post(
  '/:id/duplicate',
  requirePermission('asset:create'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const id = String(req.params['id']);
      const viewer = await viewerFor(req, 'view');
      const existing = await (db as any).asset.findFirst({ where: { id, workspaceId, deletedAt: null, ...scopeWhere(viewer) } });
      if (!existing) { res.status(404).json(errorResponse('Asset not found')); return; }

      const tag = await generateTag(db, workspaceId);
      const row = await (db as any).asset.create({
        data: {
          workspaceId,
          tag,
          name: `${existing.name} (Copy)`,
          categoryId: existing.categoryId,
          serial: null,
          condition: existing.condition ?? 'GOOD',
          status: 'AVAILABLE',
          location: existing.location ?? null,
          value: existing.value ?? 0,
          purchaseCost: existing.purchaseCost ?? 0,
          purchaseDate: existing.purchaseDate ?? null,
          vendor: existing.vendor ?? null,
          notes: existing.notes ? `Cloned from ${existing.tag}. ${existing.notes}` : `Cloned from ${existing.tag}`,
        },
        include: assetInclude,
      });
      await logHistory(db, workspaceId, row.id, 'CREATED', {
        newStatus: 'AVAILABLE',
        byEmployeeId: req.user!.employeeId ?? null,
        notes: `Duplicated from ${existing.tag}`,
      });

      const { read: readMap } = await loadModulePolicy(getTenantSlug(req), 'asset', db);
      const readRule = expandFieldRule(getFieldRule(req, 'asset', 'view'), readMap);
      res.status(201).json(successResponse(filterFields(transformAsset(row), readRule, ASSET_READ_ALWAYS_KEEP), 'Asset duplicated'));
    } catch (err: any) {
      if (err?.code === 'P2002') {
        res.status(409).json(errorResponse('Asset tag already exists'));
        return;
      }
      logApiError(req, 'assets.POST_duplicate', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

/** The asset already carrying this serial number, if any: one physical item is one record. */
async function assetWithSerial(db: PrismaClient, workspaceId: string, serial: unknown, exceptId?: string): Promise<{ tag: string; name: string } | null> {
  const value = typeof serial === 'string' ? serial.trim() : '';
  if (!value) return null;
  return db.asset.findFirst({
    where: { workspaceId, deletedAt: null, serial: { equals: value, mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { tag: true, name: true },
  });
}

const moneyRules = ['currentValue', 'value', 'purchasePrice', 'purchaseCost'].map((field) =>
  body(field).optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Cost and value must be zero or more'),
);

// ── POST /api/assets ─────────────────────────────────────────────────────────
router.post(
  '/',
  requirePermission('asset:create'),
  body('name').notEmpty().withMessage('name is required'),
  body('category').optional().isString(),
  body('condition').optional().isIn(VALID_CONDITION),
  ...moneyRules,
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const b = req.body;

      const { write: writeMap } = await loadModulePolicy(getTenantSlug(req), 'asset', db);
      const createRule = expandFieldRule(getFieldRule(req, 'asset', 'create'), writeMap);
      const violations = disallowedWriteFields(b ?? {}, createRule, ASSET_WRITE_ALWAYS_ALLOW);
      if (violations.length > 0) { res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`)); return; }

      const clash = await assetWithSerial(db, workspaceId, b.serialNumber ?? b.serial);
      if (clash) { res.status(409).json(errorResponse(`Serial number already registered on ${clash.tag} (${clash.name})`)); return; }

      const tag = b.assetTag || b.tag || await generateTag(db, workspaceId);
      const categoryId = await ensureCategory(db, b.category ?? 'other');

      const row = await (db as any).asset.create({
        data: {
          workspaceId, tag, name: b.name, categoryId,
          serial: b.serialNumber ?? b.serial ?? null,
          condition: (b.condition ?? 'GOOD').toUpperCase(),
          status: 'AVAILABLE',
          location: b.location ?? null,
          // Worth what it cost until someone records another value.
          value: Math.round(Number(b.currentValue ?? b.value ?? b.purchasePrice ?? b.purchaseCost ?? 0)),
          purchaseCost: Math.round(Number(b.purchasePrice ?? b.purchaseCost ?? 0)),
          purchaseDate: b.purchaseDate ? new Date(b.purchaseDate) : null,
          vendor: b.vendor ?? null,
          notes: b.notes ?? null,
        },
        include: assetInclude,
      });
      await logHistory(db, workspaceId, row.id, 'CREATED', { newStatus: 'AVAILABLE', byEmployeeId: req.user!.employeeId ?? null, notes: 'Asset created' });
      const { read: readMap } = await loadModulePolicy(getTenantSlug(req), 'asset', db);
      const readRule = expandFieldRule(getFieldRule(req, 'asset', 'view'), readMap);
      res.status(201).json(successResponse(filterFields(transformAsset(row), readRule, ASSET_READ_ALWAYS_KEEP), 'Asset created'));
    } catch (err: any) {
      if (err?.code === 'P2002') {
        res.status(409).json(errorResponse('Asset tag already exists'));
        return;
      }
      logApiError(req, 'assets.POST', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── PATCH/PUT /api/assets/:id ────────────────────────────────────────────────
const updateAsset = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const id = String(req.params['id']);
    const existing = await (db as any).asset.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) { res.status(404).json(errorResponse('Asset not found')); return; }

    const writeScope = await assertWriteScope(req, 'edit', existing.assignedToEmployeeId);
    if (!writeScope.ok) { res.status(writeScope.status).json(errorResponse(writeScope.message)); return; }

    const b = req.body;

    if (b.status !== undefined) {
      const statusUpper = String(b.status).toUpperCase();
      if (!VALID_STATUS.includes(statusUpper)) {
        res.status(400).json(errorResponse(`Invalid status: ${b.status}. Allowed: ${VALID_STATUS.join(', ')}`));
        return;
      }
    }

    // Who holds an asset changes only through assign/return, which keep the
    // history and emails. An edit must not leave a holder on a free or retired asset.
    const nextStatus = b.status !== undefined ? String(b.status).toUpperCase() : existing.status;
    if (nextStatus !== existing.status) {
      const held = !!existing.assignedToEmployeeId;
      if (held && (nextStatus === 'AVAILABLE' || nextStatus === 'RETIRED')) {
        res.status(400).json(errorResponse('This asset is still with an employee. Return it first.'));
        return;
      }
      if (!held && nextStatus === 'ASSIGNED') {
        res.status(400).json(errorResponse('Assign the asset to an employee instead of setting its status'));
        return;
      }
    }

    if (b.condition !== undefined) {
      const condUpperStr = String(b.condition).toUpperCase();
      if (!VALID_CONDITION.includes(condUpperStr)) {
        res.status(400).json(errorResponse(`Invalid condition: ${b.condition}. Allowed: ${VALID_CONDITION.join(', ')}`));
        return;
      }
    }

    const { write: writeMap } = await loadModulePolicy(getTenantSlug(req), 'asset', db);
    const editRule = expandFieldRule(getFieldRule(req, 'asset', 'edit'), writeMap);
    const violations = disallowedWriteFields(b ?? {}, editRule, ASSET_WRITE_ALWAYS_ALLOW);
    if (violations.length > 0) { res.status(403).json(errorResponse(`Not permitted to edit: ${violations.join(', ')}`)); return; }

    const clash = await assetWithSerial(db, req.user!.workspaceId!, b.serialNumber ?? b.serial, req.params.id as string);
    if (clash) { res.status(409).json(errorResponse(`Serial number already registered on ${clash.tag} (${clash.name})`)); return; }

    const data: any = {};
    if (b.name !== undefined) data.name = b.name;
    if (b.assetTag !== undefined || b.tag !== undefined) data.tag = b.assetTag ?? b.tag;
    if (b.serialNumber !== undefined || b.serial !== undefined) data.serial = b.serialNumber ?? b.serial;
    if (b.condition !== undefined) data.condition = String(b.condition).toUpperCase();
    if (b.status !== undefined) data.status = String(b.status).toUpperCase();
    if (b.location !== undefined) data.location = b.location;
    if (b.currentValue !== undefined || b.value !== undefined) data.value = Math.round(Number(b.currentValue ?? b.value ?? 0));
    if (b.purchasePrice !== undefined || b.purchaseCost !== undefined) data.purchaseCost = Math.round(Number(b.purchasePrice ?? b.purchaseCost ?? 0));
    if (b.purchaseDate !== undefined) data.purchaseDate = b.purchaseDate ? new Date(b.purchaseDate) : null;
    if (b.vendor !== undefined) data.vendor = b.vendor;
    if (b.notes !== undefined) data.notes = b.notes;
    if (b.category !== undefined) data.categoryId = await ensureCategory(db, b.category);

    const row = await (db as any).asset.update({ where: { id }, data, include: assetInclude });
    if (data.status && data.status !== existing.status) {
      await logHistory(db, workspaceId, id, 'STATUS_CHANGED', { previousStatus: existing.status, newStatus: data.status, byEmployeeId: req.user!.employeeId ?? null });
    }
    const { read: readMap } = await loadModulePolicy(getTenantSlug(req), 'asset', db);
    const readRule = expandFieldRule(getFieldRule(req, 'asset', 'view'), readMap);
    res.json(successResponse(filterFields(transformAsset(row), readRule, ASSET_READ_ALWAYS_KEEP), 'Asset updated'));
  } catch (err: any) {
    if (err?.code === 'P2002') {
      res.status(409).json(errorResponse('Asset tag already exists'));
      return;
    }
    logApiError(req, 'assets.UPDATE', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
};
router.patch('/:id', requirePermission('asset:edit'), param('id').notEmpty(), ...moneyRules, validateRequest, updateAsset);
router.put('/:id', requirePermission('asset:edit'), param('id').notEmpty(), ...moneyRules, validateRequest, updateAsset);

// ── POST /api/assets/:id/assign ──────────────────────────────────────────────
router.post(
  '/:id/assign',
  requirePermission('asset:edit'),
  param('id').notEmpty(),
  body('employeeId').notEmpty().withMessage('Choose an employee'),
  body('expectedReturn').optional({ values: 'falsy' }).isISO8601().withMessage('Expected return must be a valid date'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const id = String(req.params['id']);
      const { employeeId, expectedReturn, condition, notes } = req.body;
      if (expectedReturn && String(expectedReturn).slice(0, 10) < calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db)).toISOString().slice(0, 10)) {
        res.status(400).json(errorResponse('The expected return date is already in the past'));
        return;
      }

      const existing = await (db as any).asset.findFirst({ where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null } });
      if (!existing) { res.status(404).json(errorResponse('Asset not found')); return; }
      if (existing.status === 'RETIRED') { res.status(400).json(errorResponse('Cannot assign a retired asset')); return; }
      if (existing.status === 'IN_REPAIR') { res.status(400).json(errorResponse('Cannot assign an asset currently in repair')); return; }

      const employee = await (db as any).employee.findFirst({ where: { id: employeeId, workspaceId, deletedAt: null }, select: { status: true } });
      if (!employee) { res.status(404).json(errorResponse('Employee not found')); return; }
      if (employee.status === 'TERMINATED') { res.status(400).json(errorResponse('This employee has left the company')); return; }

      // Scope check runs against the assignment target, not the asset's
      // current (possibly unassigned) holder — an own/team-scope holder may
      // only hand an asset to themselves or someone in their scope.
      const writeScope = await assertWriteScope(req, 'edit', employeeId);
      if (!writeScope.ok) { res.status(writeScope.status).json(errorResponse(writeScope.message)); return; }

      // If already assigned to a different holder, log RETURNED event for the prior holder first to preserve audit history
      if (existing.status === 'ASSIGNED' && existing.assignedToEmployeeId && existing.assignedToEmployeeId !== employeeId) {
        await logHistory(db, workspaceId, id, 'RETURNED', {
          employeeId: existing.assignedToEmployeeId,
          byEmployeeId: req.user!.employeeId ?? null,
          previousStatus: existing.status,
          newStatus: 'AVAILABLE',
          notes: `Reassigned to another employee`,
        });
      }

      const row = await (db as any).asset.update({
        where: { id },
        data: {
          assignedToEmployeeId: employeeId,
          assignedByEmployeeId: req.user!.employeeId ?? null,
          assignedAt: new Date(),
          expectedReturnDate: expectedReturn ? new Date(expectedReturn) : null,
          status: 'ASSIGNED',
          condition: condition ? String(condition).toUpperCase() : existing.condition,
        },
        include: assetInclude,
      });
      await logHistory(db, workspaceId, id, 'ASSIGNED', { employeeId, byEmployeeId: req.user!.employeeId ?? null, previousStatus: existing.status, newStatus: 'ASSIGNED', condition: condition ?? null, notes: notes ?? null });
      if (row.assignedTo?.email) {
        void isEmailNotificationEnabled(db, 'asset_assigned').then((enabled) => enabled
          ? emailService.sendAssetAssigned(row.assignedTo.email, row.assignedTo.firstName, row.name, row.tag, undefined, db).catch(() => null)
          : null).catch(() => null);
      }
      if (existing.assignedToEmployeeId && existing.assignedToEmployeeId !== employeeId) {
        void (async () => {
          if (!(await isEmailNotificationEnabled(db, 'asset_returned'))) return;
          const previousHolder = await (db as any).employee.findFirst({ where: { id: existing.assignedToEmployeeId, workspaceId }, select: { email: true, firstName: true } });
          if (previousHolder?.email) await emailService.sendAssetReturned(previousHolder.email, previousHolder.firstName, existing.name, existing.tag, db).catch(() => null);
        })().catch(() => null);
      }
      res.json(successResponse(transformAsset(row), 'Asset assigned'));
    } catch (err) {
      logApiError(req, 'assets.assign', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── POST /api/assets/:id/unassign ────────────────────────────────────────────
router.post(
  '/:id/unassign',
  requirePermission('asset:edit'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const id = String(req.params['id']);
      const existing = await (db as any).asset.findFirst({ where: { id, workspaceId, deletedAt: null } });
      if (!existing) { res.status(404).json(errorResponse('Asset not found')); return; }
      if (!existing.assignedToEmployeeId) { res.status(400).json(errorResponse('Asset is not assigned')); return; }

      const writeScope = await assertWriteScope(req, 'edit', existing.assignedToEmployeeId);
      if (!writeScope.ok) { res.status(writeScope.status).json(errorResponse(writeScope.message)); return; }

      const row = await (db as any).asset.update({
        where: { id },
        data: { assignedToEmployeeId: null, assignedByEmployeeId: null, assignedAt: null, expectedReturnDate: null, status: 'AVAILABLE' },
        include: assetInclude,
      });
      await logHistory(db, workspaceId, id, 'RETURNED', { employeeId: existing.assignedToEmployeeId, byEmployeeId: req.user!.employeeId ?? null, previousStatus: existing.status, newStatus: 'AVAILABLE', notes: req.body?.notes ?? null });
      void (async () => {
        if (!(await isEmailNotificationEnabled(db, 'asset_returned'))) return;
        const previousHolder = await (db as any).employee.findFirst({ where: { id: existing.assignedToEmployeeId, workspaceId }, select: { email: true, firstName: true } });
        if (previousHolder?.email) await emailService.sendAssetReturned(previousHolder.email, previousHolder.firstName, existing.name, existing.tag, db).catch(() => null);
      })().catch(() => null);
      res.json(successResponse(transformAsset(row), 'Asset returned'));
    } catch (err) {
      logApiError(req, 'assets.unassign', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── DELETE /api/assets/:id — soft delete ─────────────────────────────────────
router.delete(
  '/:id',
  requirePermission('asset:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).asset.findFirst({ where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null } });
      if (!existing) { res.status(404).json(errorResponse('Asset not found')); return; }
      const writeScope = await assertWriteScope(req, 'delete', existing.assignedToEmployeeId);
      if (!writeScope.ok) { res.status(writeScope.status).json(errorResponse(writeScope.message)); return; }
      await (db as any).asset.update({ where: { id }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Asset deleted'));
    } catch (err) {
      logApiError(req, 'assets.DELETE', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

export default router;
