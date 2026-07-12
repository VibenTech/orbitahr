import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';

const router = Router();
router.use(authenticateToken);

const VALID_STATUS = ['AVAILABLE', 'ASSIGNED', 'IN_REPAIR', 'RETIRED'];
const VALID_CONDITION = ['NEW', 'EXCELLENT', 'GOOD', 'FAIR', 'POOR'];

const CATEGORY_NAMES: Record<string, string> = {
  it: 'IT Equipment', furniture: 'Furniture', vehicle: 'Vehicle', equipment: 'Equipment', other: 'Other',
};

const employeeSelect = {
  id: true, firstName: true, lastName: true, avatarUrl: true,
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
      const { status, category } = req.query as Record<string, string | undefined>;
      const where: any = { deletedAt: null };
      if (status) where.status = status.toUpperCase();
      if (category) where.category = { code: category.toLowerCase() };
      const rows = await (db as any).asset.findMany({ where, orderBy: { tag: 'asc' }, include: assetInclude });
      res.json(successResponse(rows.map(transformAsset), 'Assets'));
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
      const [total, byStatus, valueAgg] = await Promise.all([
        (db as any).asset.count({ where: { deletedAt: null } }),
        (db as any).asset.groupBy({ by: ['status'], where: { deletedAt: null }, _count: { id: true } }),
        (db as any).asset.aggregate({ where: { deletedAt: null }, _sum: { value: true, purchaseCost: true } }),
      ]);
      const map: Record<string, number> = {};
      for (const r of byStatus as any[]) map[r.status] = r._count.id;
      res.json(successResponse({
        total,
        available: map['AVAILABLE'] ?? 0,
        assigned: map['ASSIGNED'] ?? 0,
        inRepair: map['IN_REPAIR'] ?? 0,
        retired: map['RETIRED'] ?? 0,
        totalValue: (valueAgg._sum?.value ?? 0),
        totalPurchaseCost: (valueAgg._sum?.purchaseCost ?? 0),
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
      const rows = await (db as any).asset.findMany({
        where: { deletedAt: null, status: 'ASSIGNED', assignedToEmployeeId: { not: null } },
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

// GET /api/assets/maintenance
router.get(
  '/maintenance',
  requirePermission('asset:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const rows = await (db as any).assetMaintenance.findMany({
        where: { deletedAt: null },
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
  body('assetId').notEmpty().withMessage('assetId is required'),
  body('type').optional().isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const { assetId, type = 'Repair', status = 'Scheduled', scheduledDate, completedDate, cost = 0, vendor, notes } = req.body;

      const asset = await (db as any).asset.findFirst({ where: { id: assetId, deletedAt: null }, select: { id: true } });
      if (!asset) { res.status(404).json(errorResponse('Asset not found')); return; }

      const row = await (db as any).assetMaintenance.create({
        data: {
          workspaceId, assetId, type, status,
          scheduledDate: scheduledDate ? new Date(scheduledDate) : null,
          completedDate: completedDate ? new Date(completedDate) : null,
          cost: cost != null ? Number(cost) : 0,
          vendor: vendor ?? null, notes: notes ?? null,
        },
        include: { asset: { select: { name: true, tag: true } } },
      });
      // Optionally flip asset to IN_REPAIR when a repair is in progress
      if (type === 'Repair' && status === 'In Progress') {
        await (db as any).asset.update({ where: { id: assetId }, data: { status: 'IN_REPAIR' } });
        await logHistory(db, workspaceId, assetId, 'MAINTENANCE', { newStatus: 'IN_REPAIR', notes: `Maintenance: ${type}` });
      }
      res.status(201).json(successResponse(transformMaintenance(row), 'Maintenance scheduled'));
    } catch (err) {
      logApiError(req, 'assets.POST_maintenance', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// PATCH/PUT /api/assets/maintenance/:id
const updateMaintenance = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const id = String(req.params['id']);
    const existing = await (db as any).assetMaintenance.findFirst({ where: { id, deletedAt: null } });
    if (!existing) { res.status(404).json(errorResponse('Maintenance not found')); return; }
    const { type, status, scheduledDate, completedDate, cost, vendor, notes } = req.body;
    const data: any = {};
    if (type !== undefined) data.type = type;
    if (status !== undefined) data.status = status;
    if (scheduledDate !== undefined) data.scheduledDate = scheduledDate ? new Date(scheduledDate) : null;
    if (completedDate !== undefined) data.completedDate = completedDate ? new Date(completedDate) : null;
    if (cost !== undefined) data.cost = Number(cost);
    if (vendor !== undefined) data.vendor = vendor;
    if (notes !== undefined) data.notes = notes;
    // Completing a repair returns the asset to AVAILABLE (if it was in repair)
    if (status === 'Completed') {
      data.completedDate = data.completedDate ?? new Date();
      const asset = await (db as any).asset.findFirst({ where: { id: existing.assetId }, select: { status: true, assignedToEmployeeId: true } });
      if (asset?.status === 'IN_REPAIR') {
        const back = asset.assignedToEmployeeId ? 'ASSIGNED' : 'AVAILABLE';
        await (db as any).asset.update({ where: { id: existing.assetId }, data: { status: back } });
      }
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
      const existing = await (db as any).assetMaintenance.findFirst({ where: { id, deletedAt: null } });
      if (!existing) { res.status(404).json(errorResponse('Maintenance not found')); return; }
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
      const row = await (db as any).asset.findFirst({ where: { id: String(req.params['id']), deletedAt: null }, include: assetInclude });
      if (!row) { res.status(404).json(errorResponse('Asset not found')); return; }
      res.json(successResponse(transformAsset(row), 'Asset'));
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
      const assetId = String(req.params['id']);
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

// ── POST /api/assets ─────────────────────────────────────────────────────────
router.post(
  '/',
  requirePermission('asset:create'),
  body('name').notEmpty().withMessage('name is required'),
  body('category').optional().isString(),
  body('condition').optional().isIn(VALID_CONDITION),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const b = req.body;
      const tag = b.assetTag || b.tag || await generateTag(db, workspaceId);
      const categoryId = await ensureCategory(db, b.category ?? 'other');

      const row = await (db as any).asset.create({
        data: {
          workspaceId, tag, name: b.name, categoryId,
          serial: b.serialNumber ?? b.serial ?? null,
          condition: (b.condition ?? 'GOOD').toUpperCase(),
          status: 'AVAILABLE',
          location: b.location ?? null,
          value: (b.currentValue ?? b.value ?? 0) != null ? Number(b.currentValue ?? b.value ?? 0) : 0,
          purchaseCost: (b.purchasePrice ?? b.purchaseCost ?? 0) != null ? Number(b.purchasePrice ?? b.purchaseCost ?? 0) : 0,
          purchaseDate: b.purchaseDate ? new Date(b.purchaseDate) : null,
          vendor: b.vendor ?? null,
          notes: b.notes ?? null,
        },
        include: assetInclude,
      });
      await logHistory(db, workspaceId, row.id, 'CREATED', { newStatus: 'AVAILABLE', byEmployeeId: req.user!.employeeId ?? null, notes: 'Asset created' });
      res.status(201).json(successResponse(transformAsset(row), 'Asset created'));
    } catch (err) {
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
    const existing = await (db as any).asset.findFirst({ where: { id, deletedAt: null } });
    if (!existing) { res.status(404).json(errorResponse('Asset not found')); return; }
    const b = req.body;
    const data: any = {};
    if (b.name !== undefined) data.name = b.name;
    if (b.assetTag !== undefined || b.tag !== undefined) data.tag = b.assetTag ?? b.tag;
    if (b.serialNumber !== undefined || b.serial !== undefined) data.serial = b.serialNumber ?? b.serial;
    if (b.condition !== undefined) data.condition = String(b.condition).toUpperCase();
    if (b.status !== undefined) data.status = String(b.status).toUpperCase();
    if (b.location !== undefined) data.location = b.location;
    if (b.currentValue !== undefined || b.value !== undefined) data.value = Number(b.currentValue ?? b.value ?? 0);
    if (b.purchasePrice !== undefined || b.purchaseCost !== undefined) data.purchaseCost = Number(b.purchasePrice ?? b.purchaseCost ?? 0);
    if (b.purchaseDate !== undefined) data.purchaseDate = b.purchaseDate ? new Date(b.purchaseDate) : null;
    if (b.vendor !== undefined) data.vendor = b.vendor;
    if (b.notes !== undefined) data.notes = b.notes;
    if (b.category !== undefined) data.categoryId = await ensureCategory(db, b.category);

    const row = await (db as any).asset.update({ where: { id }, data, include: assetInclude });
    if (data.status && data.status !== existing.status) {
      await logHistory(db, workspaceId, id, 'STATUS_CHANGED', { previousStatus: existing.status, newStatus: data.status, byEmployeeId: req.user!.employeeId ?? null });
    }
    res.json(successResponse(transformAsset(row), 'Asset updated'));
  } catch (err) {
    logApiError(req, 'assets.UPDATE', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
};
router.patch('/:id', requirePermission('asset:edit'), param('id').notEmpty(), validateRequest, updateAsset);
router.put('/:id', requirePermission('asset:edit'), param('id').notEmpty(), validateRequest, updateAsset);

// ── POST /api/assets/:id/assign ──────────────────────────────────────────────
router.post(
  '/:id/assign',
  requirePermission('asset:edit'),
  param('id').notEmpty(),
  body('employeeId').notEmpty().withMessage('employeeId is required'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const id = String(req.params['id']);
      const { employeeId, expectedReturn, condition, notes } = req.body;

      const existing = await (db as any).asset.findFirst({ where: { id, deletedAt: null } });
      if (!existing) { res.status(404).json(errorResponse('Asset not found')); return; }
      if (existing.status === 'RETIRED') { res.status(400).json(errorResponse('Cannot assign a retired asset')); return; }

      const employee = await (db as any).employee.findFirst({ where: { id: employeeId, workspaceId, deletedAt: null }, select: { id: true } });
      if (!employee) { res.status(404).json(errorResponse('Employee not found')); return; }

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
      const existing = await (db as any).asset.findFirst({ where: { id, deletedAt: null } });
      if (!existing) { res.status(404).json(errorResponse('Asset not found')); return; }
      if (!existing.assignedToEmployeeId) { res.status(400).json(errorResponse('Asset is not assigned')); return; }

      const row = await (db as any).asset.update({
        where: { id },
        data: { assignedToEmployeeId: null, assignedByEmployeeId: null, assignedAt: null, expectedReturnDate: null, status: 'AVAILABLE' },
        include: assetInclude,
      });
      await logHistory(db, workspaceId, id, 'RETURNED', { employeeId: existing.assignedToEmployeeId, byEmployeeId: req.user!.employeeId ?? null, previousStatus: existing.status, newStatus: 'AVAILABLE', notes: req.body?.notes ?? null });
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
      const existing = await (db as any).asset.findFirst({ where: { id, deletedAt: null } });
      if (!existing) { res.status(404).json(errorResponse('Asset not found')); return; }
      await (db as any).asset.update({ where: { id }, data: { deletedAt: new Date(), status: existing.status } });
      res.json(successResponse(null, 'Asset deleted'));
    } catch (err) {
      logApiError(req, 'assets.DELETE', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

export default router;
