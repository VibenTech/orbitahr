import { Router } from 'express';
import type { Request, Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { sendCrudError } from '../utils/httpError';
import { sendSeatLimitError, withinSeats } from '../utils/seatLimit';

// Trash / Archived — a recovery surface for soft-deleted records. The regular
// list endpoints all filter `deletedAt: null`, so without this a soft-deleted
// row is invisible forever. Curated registry: workspace-scoped models that
// carry a `deletedAt`. Gated by the `settings` module (an admin recovery tool).
const router = Router();
router.use(authenticateToken);

interface TrashEntity {
  key: string;
  model: string;
  label: string;
  name: (r: any) => string;
}

const TRASH_ENTITIES: TrashEntity[] = [
  { key: 'employees', model: 'employee', label: 'Employee', name: (r) => `${r.firstName ?? ''} ${r.lastName ?? ''}`.trim() || r.email || r.id },
  { key: 'documents', model: 'document', label: 'Document', name: (r) => r.name ?? r.title ?? r.id },
  { key: 'expenses', model: 'expense', label: 'Expense', name: (r) => r.description || r.merchant || `Claim from ${r.createdAt.toISOString().slice(0, 10)}` },
  { key: 'assets', model: 'asset', label: 'Asset', name: (r) => r.name ?? r.assetTag ?? r.tag ?? r.id },
  { key: 'projects', model: 'project', label: 'Project', name: (r) => r.name ?? r.id },
  { key: 'disciplinary', model: 'disciplinaryCase', label: 'Disciplinary case', name: (r) => r.caseId ?? r.id },
  { key: 'disciplinaryPolicies', model: 'disciplinaryPolicy', label: 'Disciplinary policy', name: (r) => r.name ?? r.id },
  { key: 'perks', model: 'perk', label: 'Perk', name: (r) => r.name ?? r.id },
  { key: 'announcements', model: 'announcement', label: 'Announcement', name: (r) => r.title ?? r.id },
  { key: 'benefits', model: 'benefitPlan', label: 'Benefit plan', name: (r) => r.name ?? r.id },
  { key: 'jobs', model: 'job', label: 'Job', name: (r) => r.title ?? r.id },
  { key: 'compliancePolicies', model: 'compliancePolicy', label: 'Compliance policy', name: (r) => `${r.name} v${r.version}` },
  { key: 'complianceDocuments', model: 'complianceDocument', label: 'Compliance document', name: (r) => r.name ?? r.id },
  { key: 'complianceTrainings', model: 'complianceTraining', label: 'Compliance training', name: (r) => r.name ?? r.id },
  { key: 'certifications', model: 'employeeCertification', label: 'Certification', name: (r) => `${r.employeeName} — ${r.name}` },
  { key: 'auditFindings', model: 'auditFinding', label: 'Audit finding', name: (r) => r.title ?? r.id },
  { key: 'complianceReports', model: 'complianceReport', label: 'Compliance report', name: (r) => r.title ?? r.id },
  { key: 'successionPlans', model: 'successionPlan', label: 'Succession plan', name: (r) => r.role ?? r.id },
  { key: 'workforceScenarios', model: 'workforceScenario', label: 'Workforce scenario', name: (r) => r.name ?? r.id },
];

const findEntity = (key: string): TrashEntity | undefined => TRASH_ENTITIES.find((e) => e.key === key);

// GET /api/trash — all soft-deleted records across the registry (most recent first).
router.get('/', requirePermission('settings:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const perEntity = await Promise.all(
      TRASH_ENTITIES.map(async (e) => {
        let rows: any[] = [];
        try {
          rows = await (db as any)[e.model].findMany({
            where: { workspaceId, deletedAt: { not: null } },
            orderBy: { deletedAt: 'desc' },
            take: 100,
          });
        } catch {
          rows = []; // a model without workspaceId/deletedAt is skipped, not fatal
        }
        return rows.map((r) => ({
          entity: e.key,
          entityLabel: e.label,
          id: r.id,
          name: e.name(r),
          deletedAt: r.deletedAt?.toISOString?.() ?? r.deletedAt,
        }));
      }),
    );
    const items = perEntity.flat().sort((a, b) => (a.deletedAt < b.deletedAt ? 1 : -1));
    res.json(successResponse(items, 'Trash'));
  } catch (err) {
    logApiError(req, 'trash.GET', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// POST /api/trash/:entity/:id/restore — clear deletedAt.
router.post('/:entity/:id/restore', requirePermission('settings:edit'), async (req: Request, res: Response): Promise<void> => {
  const e = findEntity(String(req.params['entity']));
  if (!e) {
    res.status(404).json(errorResponse('Unknown entity'));
    return;
  }
  try {
    const db = getDb(req);
    const restore = (client: PrismaClient): Promise<{ count: number }> =>
      (client as any)[e.model].updateMany({
        where: { id: String(req.params['id']), workspaceId: req.user!.workspaceId!, deletedAt: { not: null } },
        data: { deletedAt: null },
      });
    // A restored employee can sign in again, so they need a free place.
    const result = e.key === 'employees' ? await withinSeats(req, restore) : await restore(db);
    if (result.count === 0) {
      res.status(404).json(errorResponse('Item not found in trash'));
      return;
    }
    res.json(successResponse(null, `${e.label} restored`));
  } catch (err) {
    if (sendSeatLimitError(res, err)) return;
    logApiError(req, 'trash.restore', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// DELETE /api/trash/:entity/:id — permanent hard-delete (only for rows already in trash).
// Needs settings:delete, not edit: HR can restore records but not destroy them.
router.delete('/:entity/:id', requirePermission('settings:delete'), async (req: Request, res: Response): Promise<void> => {
  const e = findEntity(String(req.params['entity']));
  if (!e) {
    res.status(404).json(errorResponse('Unknown entity'));
    return;
  }
  try {
    const db = getDb(req);
    const id = String(req.params['id']);
    const existing = await (db as any)[e.model].findFirst({
      where: { id, workspaceId: req.user!.workspaceId!, deletedAt: { not: null } },
      select: { id: true },
    });
    if (!existing) {
      res.status(404).json(errorResponse('Item not found in trash'));
      return;
    }
    // May be blocked by a Restrict FK (e.g. an employee with retained payroll
    // records) — sendCrudError surfaces that as a clean 409 rather than a 500.
    await (db as any)[e.model].delete({ where: { id } });
    res.json(successResponse(null, `${e.label} permanently deleted`));
  } catch (err) {
    sendCrudError(req, res, err, 'Could not permanently delete this item');
  }
});

export default router;
