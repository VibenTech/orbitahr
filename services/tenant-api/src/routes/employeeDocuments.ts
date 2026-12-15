import { REAL_STAFF } from '../utils/placeholderOwner';
import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import path from 'path';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb, getTenantSlug } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { storageService } from '../services/storageService';
import { employeeDocumentService } from '../services/hrExtendedService';
import { resolveWidestScope } from '../utils/permissionScope';
import { isEmployeeInScope, resolveEmployeeScope } from '../utils/employeeScope';

const router = Router();
router.use(authenticateToken);

/** True when the caller holds `document:<action>` at workspace-wide ('all')
 *  scope — the scope-aware replacement for the old `role === 'ADMIN' | 'HR'`
 *  privileged check, so the Role Builder's configured scope is honored. */
async function hasAllScope(req: Request, action: string): Promise<boolean> {
  const user = req.user!;
  if (user.isSuperAdmin) return true;
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'document', action, getDb(req));
  return scope === 'all';
}

/** Whether the caller's `document:<action>` scope covers an employee. */
async function scopeCheck(req: Request, action: string): Promise<(employeeId: string) => boolean> {
  const scope = await resolveEmployeeScope(req, 'document', action);
  return (employeeId) => !!scope && isEmployeeInScope(scope, employeeId);
}

function toIso(d: any) {
  return d?.toISOString?.() ?? d ?? null;
}
function toDateStr(d: any) {
  return d?.toISOString?.()?.slice(0, 10) ?? (typeof d === 'string' ? d.slice(0, 10) : null);
}

function transform(row: any) {
  return {
    id: row.id,
    employeeId: row.employeeId,
    employeeName: row.employee ? `${row.employee.firstName} ${row.employee.lastName}` : undefined,
    employeeAvatar: row.employee?.avatarUrl ?? undefined,
    department: row.employee?.department?.name ?? undefined,
    category: row.category,
    type: row.category,
    title: row.title,
    name: row.title,
    fileUrl: row.fileUrl,
    objectKey: row.objectKey,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    fileType: row.mimeType?.split('/')?.[1]?.toUpperCase() ?? (path.extname(row.title || '').replace('.', '').toUpperCase() || undefined),
    expiryDate: toDateStr(row.expiryDate),
    isVerified: row.isVerified,
    uploadedById: row.uploadedById,
    uploadedByName: row.uploadedBy?.name ?? undefined,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

// ── GET /api/employee-documents — mine/team (own scope) OR ?all=true (HR/Admin, every employee) ──
router.get('/', requirePermission('document:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const { employeeId, all } = req.query as Record<string, string | undefined>;

    if (all === 'true') {
      if (!(await hasAllScope(req, 'view'))) { res.status(403).json(errorResponse('You do not have permission to view all employees’ documents')); return; }
      const result = await employeeDocumentService.listAll(workspaceId, db);
      res.json(successResponse((result.data as any[]).map(transform), result.message));
      return;
    }

    const result = await employeeDocumentService.list(req.user!.employeeId ?? null, employeeId, await scopeCheck(req, 'view'), workspaceId, db);
    res.status(result.success ? 200 : 403).json(
      result.success ? successResponse((result.data as any[]).map(transform), result.message) : errorResponse(result.message),
    );
  } catch (err) {
    logApiError(req, 'employeeDocuments.GET_list', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── GET /api/employee-documents/stats — HR/Admin compliance overview ────────
router.get('/stats', requirePermission('document:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    if (!(await hasAllScope(req, 'view'))) { res.status(403).json(errorResponse('You do not have permission to view this')); return; }
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;

    const [totalDocs, verified, expiringSoon, employeesWithDocs, totalEmployees] = await Promise.all([
      (db as any).employeeDocument.count({ where: { workspaceId, deletedAt: null } }),
      (db as any).employeeDocument.count({ where: { workspaceId, deletedAt: null, isVerified: true } }),
      (db as any).employeeDocument.count({
        where: { workspaceId, deletedAt: null, expiryDate: { gte: new Date(), lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) } },
      }),
      (db as any).employeeDocument.findMany({ where: { workspaceId, deletedAt: null }, distinct: ['employeeId'], select: { employeeId: true } }),
      (db as any).employee.count({ where: { workspaceId, deletedAt: null, status: 'ACTIVE', ...REAL_STAFF } }),
    ]);

    res.json(successResponse({
      totalDocuments: totalDocs,
      verified,
      unverified: totalDocs - verified,
      expiringSoon,
      employeesWithDocuments: employeesWithDocs.length,
      employeesMissingDocuments: Math.max(0, totalEmployees - employeesWithDocs.length),
      totalEmployees,
    }, 'Employee document stats'));
  } catch (err) {
    logApiError(req, 'employeeDocuments.GET_stats', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── POST /api/employee-documents ─────────────────────────────────────────────
router.post(
  '/',
  requirePermission('document:create'),
  body('employeeId').notEmpty().withMessage('Choose an employee'),
  body('title').trim().notEmpty().withMessage('title is required'),
  body('objectKey').notEmpty().withMessage('Attach a file first'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const tenantSlug = getTenantSlug(req);
      const b = req.body;

      const objectKey = String(b.objectKey);
      if (!objectKey.startsWith(`tenants/${tenantSlug}/documents/`)) {
        res.status(403).json(errorResponse('objectKey does not belong to this workspace')); return;
      }
      let sizeBytes = 0;
      let mimeType: string | null = null;
      try {
        const stat = await storageService.statObject(objectKey);
        sizeBytes = stat.size;
        mimeType = stat.metaData['content-type'] ?? stat.metaData['Content-Type'] ?? null;
      } catch {
        res.status(400).json(errorResponse('Uploaded file could not be found in storage')); return;
      }
      const fileUrl = b.fileUrl ?? `/api/uploads/${objectKey}`;

      const result = await employeeDocumentService.create(
        req.user!.userId,
        req.user!.employeeId ?? null,
        await scopeCheck(req, 'create'),
        workspaceId,
        { employeeId: b.employeeId, category: b.category || 'OTHER', title: b.title, fileUrl, objectKey, mimeType: mimeType ?? undefined, sizeBytes, expiryDate: b.expiryDate },
        db,
      );
      res.status(result.success ? 201 : 400).json(
        result.success ? successResponse(transform(result.data), result.message) : errorResponse(result.message),
      );
    } catch (err) {
      logApiError(req, 'employeeDocuments.POST', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── PATCH /api/employee-documents/:id — HR/Admin: verify, edit category/title/expiry ──
router.patch('/:id', requirePermission('document:edit'), param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const { category, title, expiryDate, isVerified } = req.body;
    const result = await employeeDocumentService.update(req.user!.employeeId ?? null, await scopeCheck(req, 'edit'), workspaceId, String(req.params['id']), { category, title, expiryDate, isVerified }, db);
    res.status(result.success ? 200 : 400).json(
      result.success ? successResponse(transform(result.data), result.message) : errorResponse(result.message),
    );
  } catch (err) {
    logApiError(req, 'employeeDocuments.PATCH', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── DELETE /api/employee-documents/:id ───────────────────────────────────────
router.delete('/:id', requirePermission('document:delete'), param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const result = await employeeDocumentService.delete(await scopeCheck(req, 'delete'), workspaceId, String(req.params['id']), db);
    res.status(result.success ? 200 : 400).json(
      result.success ? successResponse(null, result.message) : errorResponse(result.message),
    );
  } catch (err) {
    logApiError(req, 'employeeDocuments.DELETE', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

export default router;
