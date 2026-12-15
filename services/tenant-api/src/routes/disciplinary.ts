import { Router } from 'express';
import type { Request, Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb, getTenantSlug } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { isEmployeeInScope, resolveEmployeeScope, type EmployeeScopeContext } from '../utils/employeeScope';
import { isDecidingOwnRequest } from '../utils/ownDecision';
import { calendarDay, getWorkspaceTimezone } from '../utils/workspaceTime';
import { successResponse, errorResponse } from '../utils/response';
import { NotificationService } from '../services/notificationService';
import { disallowedWriteFields, expandFieldRule, filterFields, getFieldRule, canSeeField } from '../utils/fieldAccess';
import { loadModulePolicy } from '../utils/fieldPolicyLoader';

const router = Router();
const notificationService = new NotificationService();

/* Field-level WRITE enforcement for the live disciplinary surface (Phase 7).
   The field→wire-key map now comes from the field_policies table via
   loadModulePolicy (falling back to FIELD_POLICY_REGISTRY). The catalog groups
   the narrative fields (description/notes/resolution) under the "type" id,
   matching the read-side mapping. Structural date fields the form always
   submits are always allowed. */
/** Whether this id is an employee of the workspace. */
async function worksHere(employeeId: string, workspaceId: string, db: PrismaClient): Promise<boolean> {
  return (await db.employee.count({ where: { id: employeeId, workspaceId, deletedAt: null } })) > 0;
}

const DISCIPLINARY_WRITE_ALWAYS_ALLOW = ['reportedDate', 'actionDate'];

/* Field-level READ filtering (RBAC-B2). Structural/relational keys the field
   picker doesn't govern — always kept so restricting a catalog field can't
   break the list's chrome (id, employee identity, dates, audit trail). */
const DISCIPLINARY_READ_ALWAYS_KEEP = [
  'id', 'employeeId', 'employeeName', 'reportedDate', 'actionDate',
  'issuedById', 'issuedByEmployeeId', 'issuedBy', 'resolvedAt', 'createdAt', 'updatedAt',
];

const VALID_TYPES = ['VERBAL_WARNING', 'WRITTEN_WARNING', 'FINAL_WARNING', 'SUSPENSION', 'PIP', 'TERMINATION'];
const VALID_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const VALID_STATUSES = ['ACTIVE', 'RESOLVED', 'APPEALED', 'WITHDRAWN'];

const TYPE_LABEL: Record<string, string> = {
  VERBAL_WARNING: 'Verbal warning',
  WRITTEN_WARNING: 'Written warning',
  FINAL_WARNING: 'Final warning',
  SUSPENSION: 'Suspension',
  PIP: 'PIP',
  TERMINATION: 'Termination',
};

const employeeSelect = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  department: { select: { name: true } },
};

function transformRow(row: any) {
  const empName = row.employee
    ? `${row.employee.firstName} ${row.employee.lastName}`
    : null;
  const issuerName = row.issuedBy
    ? `${row.issuedBy.firstName} ${row.issuedBy.lastName}`
    : null;

  return {
    id: row.id,
    caseId: row.caseId,
    employeeId: row.employeeId,
    employeeName: empName,
    employee: row.employee ?? null,
    type: row.type,
    severity: row.severity,
    status: row.status,
    reportedDate: row.reportedDate?.toISOString?.()?.slice(0, 10) ?? row.reportedDate,
    actionDate: row.actionDate?.toISOString?.()?.slice(0, 10) ?? null,
    issuedById: issuerName,
    issuedByEmployeeId: row.issuedByEmployeeId,
    issuedBy: row.issuedBy ?? null,
    investigatorId: row.investigatorId,
    description: row.description,
    notes: row.notes,
    resolution: row.resolution,
    resolvedAt: row.resolvedAt?.toISOString?.() ?? null,
    createdAt: row.createdAt?.toISOString?.() ?? row.createdAt,
    updatedAt: row.updatedAt?.toISOString?.() ?? row.updatedAt,
  };
}

/** Generate a sequential case ID like DISC-2026-042 */
async function generateCaseId(db: any): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `DISC-${year}-`;
  const last = await db.disciplinaryCase.findFirst({
    // caseId is globally unique in the tenant DB; selecting the counter per
    // workspace makes the first case in every workspace collide.
    where: { caseId: { startsWith: prefix } },
    orderBy: { caseId: 'desc' },
    select: { caseId: true },
  });
  const seq = last
    ? parseInt(last.caseId.slice(prefix.length), 10) + 1
    : 1;
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

router.use(authenticateToken);

/** Cases about the employees the caller's scope covers; none without a grant. */
function inScope(scope: EmployeeScopeContext | null): { employeeId?: { in: string[] } } {
  if (!scope) return { employeeId: { in: [] } };
  return scope.employeeIds ? { employeeId: { in: scope.employeeIds } } : {};
}

export async function listActions(req: Request, res: Response): Promise<void> {
  try {
    const db = getDb(req);
    const { status, type, employeeId } = req.query as Record<string, string | undefined>;

    const scope = await resolveEmployeeScope(req, 'disciplinary', 'view');
    const where: any = { workspaceId: req.user!.workspaceId!, deletedAt: null, AND: [inScope(scope)] };
    if (status) where.status = status;
    if (type) where.type = type;
    if (employeeId) where.employeeId = employeeId;

    const rows = await (db as any).disciplinaryCase.findMany({
      where,
      orderBy: { reportedDate: 'desc' },
      include: {
        employee: { select: employeeSelect },
        issuedBy: { select: employeeSelect },
      },
    });

    const { read: readMap } = await loadModulePolicy(getTenantSlug(req), 'disciplinary', db);
    const rule = expandFieldRule(getFieldRule(req, 'disciplinary', 'view'), readMap);
    res.json(successResponse(filterFields(rows.map(transformRow), rule, DISCIPLINARY_READ_ALWAYS_KEEP), 'Disciplinary cases'));
  } catch (err) {
    logApiError(req, 'disciplinary.GET_list', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
}

// GET /api/disciplinary — flat list of all cases (open + history)
router.get(
  '/',
  requirePermission('disciplinary:view'),
  listActions,
);

// GET /api/disciplinary/stats — aggregate stats for dashboard
router.get(
  '/stats',
  requirePermission('disciplinary:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const base = { workspaceId: req.user!.workspaceId!, deletedAt: null, ...inScope(await resolveEmployeeScope(req, 'disciplinary', 'view')) };
      const now = new Date();
      const since90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      const since30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      // Monthly buckets for last 6 months
      const months: { label: string; start: Date; end: Date }[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
        months.push({
          label: d.toLocaleString('en-US', { month: 'short' }),
          start: d,
          end,
        });
      }

      const [open, resolved90, byType90, resolvedRows] = await Promise.all([
        (db as any).disciplinaryCase.count({ where: { ...base, status: { in: ['ACTIVE', 'APPEALED'] } } }),
        (db as any).disciplinaryCase.count({
          where: { ...base, status: 'RESOLVED', resolvedAt: { gte: since90 } },
        }),
        (db as any).disciplinaryCase.groupBy({
          by: ['type'],
          where: { ...base, reportedDate: { gte: since90 } },
          _count: { id: true },
        }),
        (db as any).disciplinaryCase.findMany({
          where: { ...base, status: 'RESOLVED', resolvedAt: { not: null } },
          select: { reportedDate: true, resolvedAt: true },
        }),
      ]);

      // Avg resolution time in days
      let avgResolutionDays = 0;
      if (resolvedRows.length > 0) {
        const totalMs = (resolvedRows as any[]).reduce((sum: number, r: any) => {
          return sum + (new Date(r.resolvedAt).getTime() - new Date(r.reportedDate).getTime());
        }, 0);
        avgResolutionDays = Math.round(totalMs / resolvedRows.length / (1000 * 60 * 60 * 24));
      }

      // Monthly count
      const monthlyCounts = await Promise.all(
        months.map(async (m) => ({
          m: m.label,
          count: await (db as any).disciplinaryCase.count({
            where: { ...base, reportedDate: { gte: m.start, lt: m.end } },
          }),
        })),
      );

      // Type breakdown
      const incidentsByType = (byType90 as any[]).map((g: any) => ({
        type: TYPE_LABEL[g.type] ?? g.type,
        rawType: g.type,
        count: g._count.id,
      }));

      const rule = getFieldRule(req, 'disciplinary', 'view');

      res.json(successResponse({
        openCases: open,
        resolvedLast90d: resolved90,
        avgResolutionDays,
        byType: canSeeField(rule, 'type') ? incidentsByType : [],
        byMonth: monthlyCounts,
      }, 'Disciplinary stats'));
    } catch (err) {
      logApiError(req, 'disciplinary.GET_stats', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// GET /api/disciplinary/:id
router.get(
  '/:id',
  requirePermission('disciplinary:view'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const row = await (db as any).disciplinaryCase.findFirst({
        where: { id: String(req.params['id']), workspaceId: req.user!.workspaceId!, deletedAt: null, ...inScope(await resolveEmployeeScope(req, 'disciplinary', 'view')) },
        include: {
          employee: { select: employeeSelect },
          issuedBy: { select: employeeSelect },
        },
      });
      if (!row) {
        res.status(404).json(errorResponse('Case not found'));
        return;
      }
      const { read: readMap } = await loadModulePolicy(getTenantSlug(req), 'disciplinary', db);
      const rule = expandFieldRule(getFieldRule(req, 'disciplinary', 'view'), readMap);
      res.json(successResponse(filterFields(transformRow(row), rule, DISCIPLINARY_READ_ALWAYS_KEEP), 'Disciplinary case'));
    } catch (err) {
      logApiError(req, 'disciplinary.GET_one', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// POST /api/disciplinary — create new case
router.post(
  '/',
  requirePermission('disciplinary:create'),
  body('employeeId').notEmpty().withMessage('Choose an employee'),
  body('type').isIn(VALID_TYPES).withMessage(`type must be one of: ${VALID_TYPES.join(', ')}`),
  body('severity').optional().isIn(VALID_SEVERITIES),
  body('reportedDate').notEmpty().withMessage('Report date is required'),
  body('description').optional().trim(),
  body('notes').optional().trim(),
  body('investigatorId').optional().trim(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;

      const { write: writeMap } = await loadModulePolicy(getTenantSlug(req), 'disciplinary', db);
      const createRule = expandFieldRule(getFieldRule(req, 'disciplinary', 'create'), writeMap);
      const createViolations = disallowedWriteFields(req.body ?? {}, createRule, DISCIPLINARY_WRITE_ALWAYS_ALLOW);
      if (createViolations.length > 0) {
        res.status(403).json(errorResponse(`Not permitted to edit: ${createViolations.join(', ')}`));
        return;
      }

      const {
        employeeId,
        type,
        severity = 'LOW',
        reportedDate,
        actionDate,
        description,
        notes,
        investigatorId,
      } = req.body;

      const employee = await (db as any).employee.findFirst({
        where: { id: employeeId, workspaceId, deletedAt: null },
        select: { id: true, firstName: true, userId: true },
      });
      if (!employee) {
        res.status(404).json(errorResponse('Employee not found'));
        return;
      }

      const scope = await resolveEmployeeScope(req, 'disciplinary', 'create');
      if (!scope || !isEmployeeInScope(scope, employeeId)) {
        res.status(403).json(errorResponse('You do not have permission to open a case for this employee'));
        return;
      }
      if (isDecidingOwnRequest(req.user!, employeeId)) {
        res.status(403).json(errorResponse('You cannot open a case about yourself'));
        return;
      }
      const reported = new Date(reportedDate);
      const today = calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db));
      if (Number.isNaN(reported.getTime()) || (actionDate && Number.isNaN(new Date(actionDate).getTime()))) {
        res.status(400).json(errorResponse('Enter a valid date'));
        return;
      }
      if (reported > today) {
        res.status(400).json(errorResponse('The reported date cannot be in the future'));
        return;
      }
      if (investigatorId && investigatorId === employeeId) {
        res.status(400).json(errorResponse('The employee cannot investigate their own case'));
        return;
      }
      if (investigatorId && !(await worksHere(investigatorId, workspaceId, db))) {
        res.status(400).json(errorResponse('Choose the investigator from your employees'));
        return;
      }

      const issuedByEmployeeId = req.user!.employeeId ?? null;
      const caseId = await generateCaseId(db);


      const row = await (db as any).disciplinaryCase.create({
        data: {
          workspaceId,
          caseId,
          employeeId,
          type,
          severity,
          status: 'ACTIVE',
          reportedDate: new Date(reportedDate),
          actionDate: actionDate ? new Date(actionDate) : null,
          issuedByEmployeeId: issuedByEmployeeId ?? null,
          investigatorId: investigatorId ?? null,
          description: description ?? null,
          notes: notes ?? null,
        },
        include: {
          employee: { select: employeeSelect },
          issuedBy: { select: employeeSelect },
        },
      });

      // Notify the affected employee
      if (employee.userId) {
        notificationService.create(
          employee.userId,
          `Disciplinary action — ${TYPE_LABEL[type] ?? type}`,
          `A disciplinary case (${caseId}) has been opened. Please contact HR for details.`,
          db,
          { type: 'warning', category: 'system' },
        ).catch(() => {});
      }

      res.status(201).json(successResponse(transformRow(row), 'Case created'));
    } catch (err) {
      logApiError(req, 'disciplinary.POST_create', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

export async function updateAction(req: Request, res: Response): Promise<void> {
  try {
    const db = getDb(req);
    const id = String(req.params['id']);
    const existing = await (db as any).disciplinaryCase.findFirst({
      where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null, ...inScope(await resolveEmployeeScope(req, 'disciplinary', 'edit')) },
    });
    if (!existing) {
      res.status(404).json(errorResponse('Case not found'));
      return;
    }
    if (isDecidingOwnRequest(req.user!, existing.employeeId)) {
      res.status(403).json(errorResponse('Someone else has to handle a case about you'));
      return;
    }

    const { write: writeMap } = await loadModulePolicy(getTenantSlug(req), 'disciplinary', db);
    const editRule = expandFieldRule(getFieldRule(req, 'disciplinary', 'edit'), writeMap);
    const editViolations = disallowedWriteFields(req.body ?? {}, editRule, DISCIPLINARY_WRITE_ALWAYS_ALLOW);
    if (editViolations.length > 0) {
      res.status(403).json(errorResponse(`Not permitted to edit: ${editViolations.join(', ')}`));
      return;
    }

    const { status, type, severity, notes, resolution, description, reportedDate, actionDate, investigatorId } = req.body;
    if ([reportedDate, actionDate].some((d) => d && Number.isNaN(new Date(d).getTime()))) {
      res.status(400).json(errorResponse('Enter a valid date'));
      return;
    }
    if (reportedDate && new Date(reportedDate) > calendarDay(new Date(), await getWorkspaceTimezone(req.user!.workspaceId!, db))) {
      res.status(400).json(errorResponse('The reported date cannot be in the future'));
      return;
    }
    if (investigatorId && investigatorId === existing.employeeId) {
      res.status(400).json(errorResponse('The employee cannot investigate their own case'));
      return;
    }
    // Older cases hold a typed name here; saving one unchanged is fine.
    if (investigatorId && investigatorId !== existing.investigatorId && !(await worksHere(investigatorId, req.user!.workspaceId!, db))) {
      res.status(400).json(errorResponse('Choose the investigator from your employees'));
      return;
    }
    const updateData: any = {};
    if (status !== undefined) {
      updateData.status = status;
      if (status === 'RESOLVED' && !existing.resolvedAt) {
        updateData.resolvedAt = new Date();
      } else if (status !== 'RESOLVED') {
        // Reopened or appealed: it no longer counts as resolved.
        updateData.resolvedAt = null;
      }
    }
    if (type !== undefined) updateData.type = type;
    if (severity !== undefined) updateData.severity = severity;
    if (notes !== undefined) updateData.notes = notes;
    if (resolution !== undefined) updateData.resolution = resolution;
    if (description !== undefined) updateData.description = description;
    if (reportedDate) updateData.reportedDate = new Date(reportedDate);
    if (actionDate !== undefined) updateData.actionDate = actionDate ? new Date(actionDate) : null;
    if (investigatorId !== undefined) updateData.investigatorId = investigatorId || null;

    const row = await (db as any).disciplinaryCase.update({
      where: { id },
      data: updateData,
      include: {
        employee: { select: employeeSelect },
        issuedBy: { select: employeeSelect },
      },
    });

    res.json(successResponse(transformRow(row), 'Case updated'));
  } catch (err) {
    logApiError(req, 'disciplinary.PUT_update', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
}

// PATCH|PUT /api/disciplinary/:id — update case
const updateValidators = [
  param('id').notEmpty(),
  body('status').optional().isIn(VALID_STATUSES),
  body('type').optional().isIn(VALID_TYPES),
  body('severity').optional().isIn(VALID_SEVERITIES),
  body('notes').optional().trim(),
  body('resolution').optional().trim(),
  body('description').optional().trim(),
  body('investigatorId').optional().trim(),
  validateRequest,
];
router.patch('/:id', requirePermission('disciplinary:edit'), ...updateValidators, updateAction);
router.put('/:id', requirePermission('disciplinary:edit'), ...updateValidators, updateAction);

// DELETE /api/disciplinary/:id — soft delete
// POST /api/disciplinary/bulk — workspace-scoped soft-delete of many cases.
router.post(
  '/bulk',
  requirePermission('disciplinary:delete'),
  body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
  body('action').isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const { ids, action } = req.body as { ids: string[]; action: string };
      if (!['delete', 'archive'].includes(action)) {
        res.status(400).json(errorResponse('action must be delete or archive'));
        return;
      }
      const result = await (db as any).disciplinaryCase.updateMany({
        where: { id: { in: ids.filter((i) => typeof i === 'string') }, workspaceId, deletedAt: null, ...inScope(await resolveEmployeeScope(req, 'disciplinary', 'delete')) },
        data: { deletedAt: new Date() },
      });
      res.json(successResponse({ count: result.count }, `Bulk ${action} complete`));
    } catch (err) {
      logApiError(req, 'disciplinary.bulk', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.delete(
  '/:id',
  requirePermission('disciplinary:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).disciplinaryCase.findFirst({
        where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null, ...inScope(await resolveEmployeeScope(req, 'disciplinary', 'delete')) },
      });
      if (!existing) {
        res.status(404).json(errorResponse('Case not found'));
        return;
      }
      if (isDecidingOwnRequest(req.user!, existing.employeeId)) {
        res.status(403).json(errorResponse('Someone else has to handle a case about you'));
        return;
      }
      await (db as any).disciplinaryCase.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      res.json(successResponse(null, 'Case deleted'));
    } catch (err) {
      logApiError(req, 'disciplinary.DELETE', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

export default router;
