import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requireModuleInPlan, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { hasPermission } from '../utils/hasPermission';
import { reportViewer } from '../utils/reportScope';
import { employeeScopeWhere, type EmployeeViewer } from '../services/employeeService';
import { getDb } from '../utils/getDb';
import { sendSeatLimitError, withinSeats } from '../utils/seatLimit';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { OffboardingService } from '../services/offboardingService';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const router = Router();
const svc = new OffboardingService();

/* Field-level read policy for the offboarding module — maps the Role Builder's
   catalog field ids (rbac.ts) to the wire keys the offboarding process rows
   carry. `reason` is the sensitive field and is left out of the always-keep
   list so a role can exclude it. (The existing non-HR exit-interview response
   stripping is separate business logic and is applied before this filter.) */
const OFFBOARDING_READ_MAP: Record<string, readonly string[]> = {
  employee: ['employee'],
  exit_date: ['lastWorkingDate'],
  reason: ['reason'],
  checklist: ['tasks'],
  status: ['status'],
};
const OFFBOARDING_READ_ALWAYS_KEEP = [
  'id', 'userId', 'initiatedById', 'initiatedBy', 'employee', 'notes',
  'exitInterview', 'createdAt', 'updatedAt', 'deletedAt',
] as const;
const offboardingReadRule = (req: Request) =>
  expandFieldRule(getFieldRule(req, 'offboarding', 'view'), OFFBOARDING_READ_MAP);

router.use(authenticateToken, requireModuleInPlan('offboarding'));

/** Whose exit the caller may see: everyone for HR, otherwise the scope of `offboarding:view`. */
async function offboardingViewer(req: Request): Promise<EmployeeViewer> {
  const viewer = await reportViewer(req, 'offboarding', 'view');
  return hasPermission(req.user!, 'offboarding:edit') ? { ...viewer, scope: 'all' } : viewer;
}

router.get(
  '/',
  requirePermission('offboarding:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'offboarding:edit');
      const limitRaw = parseInt(String(req.query['limit'] ?? ''), 10);
      const take = Number.isFinite(limitRaw) ? Math.min(100, limitRaw) : undefined;
      const r = await svc.list(await offboardingViewer(req), !!isHr, req.user!.workspaceId!, getDb(req), { take });

      // Restrict responses if not HR
      if (!isHr && Array.isArray(r.data)) {
        r.data = r.data.map((row) => {
          if (row.exitInterview) {
            return {
              ...row,
              exitInterview: {
                ...row.exitInterview,
                responses: undefined,
              },
            };
          }
          return row;
        });
      }

      res.json(successResponse(filterFields(r.data, offboardingReadRule(req), OFFBOARDING_READ_ALWAYS_KEEP), r.message));
    } catch (err) {
      logApiError(req, 'offboarding.GET_list', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

/**
 * Exit interviews and flight-risk flags are confidential HR material: only
 * someone who sees offboarding across the whole workspace gets them. A team
 * manager doesn't (the feedback is often about them), nor does an employee.
 */
async function seesAllOffboarding(req: Request): Promise<boolean> {
  return (await reportViewer(req, 'offboarding', 'view')).scope === 'all';
}

router.get(
  '/exit-interviews',
  requirePermission('offboarding:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!(await seesAllOffboarding(req))) {
        res.json(successResponse([], 'Exit interviews'));
        return;
      }
      const r = await svc.listExitInterviews(getDb(req), req.user!.workspaceId!);
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      logApiError(req, 'offboarding.GET_exit_interviews', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.get(
  '/retention-risk',
  requirePermission('offboarding:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!(await seesAllOffboarding(req))) {
        res.json(successResponse([], 'Retention risk analysis'));
        return;
      }
      const r = await svc.getRetentionRisk(getDb(req), req.user!.workspaceId!);
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      logApiError(req, 'offboarding.GET_retention_risk', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.get(
  '/:id/settlement',
  requirePermission('offboarding:view'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      // It is worked out from their pay, so a manager doesn't get it: only HR, whole-company viewers and the person leaving.
      const process = await svc.getById(req.params["id"] as string, getDb(req), req.user!.workspaceId!);
      if (!process.success) {
        res.status(404).json(errorResponse(process.message));
        return;
      }
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'offboarding:edit');
      if (!isHr && process.data.userId !== req.user!.employeeId && !(await seesAllOffboarding(req))) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }
      const r = await svc.getFinalSettlement(req.params["id"] as string, getDb(req), req.user!.workspaceId!);
      if (!r.success) {
        res.status(r.message === 'Process not found' ? 404 : 400).json(errorResponse(r.message));
        return;
      }
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      logApiError(req, 'offboarding.GET_settlement', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.get(
  '/:id',
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.getById(req.params["id"] as string, getDb(req), req.user!.workspaceId!);
      if (!r.success) {
        res.status(404).json(errorResponse(r.message));
        return;
      }
      const row = r.data as { userId: string; employee: { managerId: string | null }; exitInterview?: any };
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'offboarding:edit');
      const isSelf = row.userId === req.user!.employeeId;
      const isManager = row.employee?.managerId === req.user!.employeeId;
      const inScope = async () => !!(await getDb(req).employee.findFirst({
        where: { AND: [{ id: row.userId, workspaceId: req.user!.workspaceId! }, employeeScopeWhere(await offboardingViewer(req))] },
        select: { id: true },
      }));
      if (!isSelf && !isManager && !(await inScope())) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }
      // Strip responses if non-HR
      if (!isHr && row.exitInterview) {
        row.exitInterview.responses = undefined;
      }
      res.json(successResponse(filterFields(r.data, offboardingReadRule(req), OFFBOARDING_READ_ALWAYS_KEEP), r.message));
    } catch (err) {
      logApiError(req, 'offboarding.GET_by_id', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.post(
  '/',
  requirePermission('offboarding:create'),
  body('userId').notEmpty().withMessage('Choose a person'),
  body('reason')
    .notEmpty()
    .isIn(['RESIGNATION', 'TERMINATION', 'CONTRACT_END', 'RETIREMENT'])
    .withMessage('Valid reason is required'),
  body('lastWorkingDate').isISO8601().withMessage('Last working day must be a valid date'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId, reason, lastWorkingDate, notes } = req.body;
      const initiatedById = req.user!.employeeId;
      if (!initiatedById) {
        res.status(400).json(errorResponse('An employee profile is required to initiate offboarding'));
        return;
      }
      const r = await svc.initiate(
        { userId, initiatedById, reason, lastWorkingDate: new Date(lastWorkingDate), notes, maxUsers: req.tenant!.maxUsers },
        getDb(req),
        req.user!.workspaceId!,
      );
      res.status(r.success ? 201 : 400).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch (err) {
      if (sendSeatLimitError(res, err)) return;
      logApiError(req, 'offboarding.POST_initiate', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.patch(
  '/:id/status',
  requirePermission('offboarding:edit'),
  param('id').notEmpty(),
  body('status').isIn(['IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await withinSeats(req, (db) => svc.updateStatus(req.params["id"] as string, req.body.status, db, req.user!.workspaceId!));
      res.status(r.success ? 200 : 404).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch (err) {
      if (sendSeatLimitError(res, err)) return;
      logApiError(req, 'offboarding.PATCH_status', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// General edit endpoint for CRUD operations (e.g. PATCH /api/offboarding-processes/:id or PATCH /api/offboarding/:id)
router.patch(
  '/:id',
  requirePermission('offboarding:edit'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { status, reason, lastWorkingDate, notes } = req.body;
      const current = await svc.getById(req.params['id'] as string, getDb(req), req.user!.workspaceId!);
      if (!current.success) {
        res.status(404).json(errorResponse(current.message));
        return;
      }
      if (status) {
        const r = await withinSeats(req, (db) => svc.updateStatus(req.params["id"] as string, status, db, req.user!.workspaceId!));
        if (!r.success) {
          res.status(400).json(errorResponse(r.message));
          return;
        }
      }
      const dataToUpdate: Record<string, any> = {};
      if (reason) dataToUpdate['reason'] = reason;
      if (lastWorkingDate) dataToUpdate['lastWorkingDate'] = new Date(lastWorkingDate);
      if (notes !== undefined) dataToUpdate['notes'] = notes;

      if (Object.keys(dataToUpdate).length > 0) {
        const row = await getDb(req).offboardingProcess.update({
          where: { id: req.params['id'] as string },
          data: dataToUpdate,
        });
        res.json(successResponse(row, 'Process updated'));
        return;
      }
      const existing = await svc.getById(req.params['id'] as string, getDb(req), req.user!.workspaceId!);
      res.json(successResponse(existing.data, 'Process updated'));
    } catch (err) {
      if (sendSeatLimitError(res, err)) return;
      logApiError(req, 'offboarding.PATCH_update', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.delete(
  '/:id',
  requirePermission('offboarding:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.deleteProcess(req.params["id"] as string, getDb(req), req.user!.workspaceId!);
      res.status(r.success ? 200 : 404).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch (err) {
      logApiError(req, 'offboarding.DELETE_process', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.patch(
  '/tasks/:taskId/toggle',
  param('taskId').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.completeTask(req.params["taskId"] as string, getDb(req), req.user!.workspaceId!, {
        userId: req.user!.employeeId ?? req.user!.userId,
        permissions: req.userPermissions,
        isSuperAdmin: req.user!.isSuperAdmin,
      });
      if (!r.success && r.message === 'Access denied') {
        res.status(403).json(errorResponse(r.message));
        return;
      }
      res.status(r.success ? 200 : 404).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch (err) {
      logApiError(req, 'offboarding.PATCH_task_toggle', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.post(
  '/:id/exit-interview',
  param('id').notEmpty(),
  body('responses').isObject(),
  body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Rating must be an integer from 1 to 5'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { responses, rating, summary } = req.body;
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'offboarding:edit');
      const r = await svc.submitExitInterview(
        req.params['id'] as string,
        { responses, rating, summary, conductedById: isHr ? req.user!.employeeId ?? undefined : undefined },
        getDb(req),
        req.user!.workspaceId!,
        { userId: req.user!.employeeId ?? req.user!.userId, permissions: req.userPermissions, isSuperAdmin: req.user!.isSuperAdmin },
      );
      if (!r.success) {
        const status = r.message === 'Access denied' ? 403 : r.message === 'Process not found' ? 404 : 400;
        res.status(status).json(errorResponse(r.message));
        return;
      }
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      logApiError(req, 'offboarding.POST_exit_interview', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

export default router;
