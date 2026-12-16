import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { hasPermission } from '../utils/hasPermission';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { sendSeatLimitError, withinSeats } from '../utils/seatLimit';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { reportViewer } from '../utils/reportScope';
import { employeeScopeWhere, type EmployeeViewer } from '../services/employeeService';
import { OnboardingService } from '../services/onboardingService';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const router = Router();
const svc = new OnboardingService();

/* Field-level read policy for the onboarding module — maps the Role Builder's
   catalog field ids (rbac.ts) to the wire keys the onboarding process rows
   carry. No sensitive fields here; the employee subject is always kept. */
const ONBOARDING_READ_MAP: Record<string, readonly string[]> = {
  employee: ['employee'],
  role: ['role'],
  start_date: ['startDate'],
  progress: ['progress'],
  tasks: ['tasks'],
  stage: ['stage'],
};
const ONBOARDING_READ_ALWAYS_KEEP = [
  'id', 'userId', 'initiatedById', 'initiatedBy', 'employee', 'targetDate',
  'notes', 'status', 'createdAt', 'updatedAt', 'deletedAt',
] as const;
const onboardingReadRule = (req: Request) =>
  expandFieldRule(getFieldRule(req, 'onboarding', 'view'), ONBOARDING_READ_MAP);

/** HR rights over every checklist. */
const managesAll = (req: Request): boolean =>
  !!(req.user!.isSuperAdmin || hasPermission(req.user!, 'onboarding:edit') || hasPermission(req.user!, 'employee:edit'));

/** Whose onboarding the caller may see: everyone for HR, otherwise the scope of `onboarding:view`. */
async function onboardingViewer(req: Request): Promise<EmployeeViewer> {
  const viewer = await reportViewer(req, 'onboarding', 'view');
  return managesAll(req) ? { ...viewer, scope: 'all' } : viewer;
}

/** The new hire and their manager always may; anyone else needs the hire within their scope. */
async function maySeeProcess(req: Request, row: { userId: string; employee: { managerId: string | null } }): Promise<boolean> {
  const me = req.user!.employeeId;
  if (me && (row.userId === me || row.employee?.managerId === me)) return true;
  const inScope = employeeScopeWhere(await onboardingViewer(req));
  return !!(await getDb(req).employee.findFirst({ where: { AND: [{ id: row.userId, workspaceId: req.user!.workspaceId! }, inScope] }, select: { id: true } }));
}

router.use(authenticateToken);

router.get(
  '/',
  requirePermission('onboarding:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.list(await onboardingViewer(req), req.user!.workspaceId!, getDb(req));
      res.json(successResponse(filterFields(r.data, onboardingReadRule(req), ONBOARDING_READ_ALWAYS_KEEP), r.message));
    } catch (err) {
      logApiError(req, 'onboarding.GET_list', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.get('/templates', requirePermission('onboarding:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.listTemplates(getDb(req), req.user!.workspaceId!);
    res.json(successResponse(r.data, r.message));
  } catch (err) {
    logApiError(req, 'onboarding.GET_templates', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
});

router.get('/today-tasks', requirePermission('onboarding:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.getTodayTasks(await onboardingViewer(req), managesAll(req), req.user!.workspaceId!, getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch (err) {
    logApiError(req, 'onboarding.GET_today_tasks', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
});

router.get('/upcoming-starts', requirePermission('onboarding:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.getUpcomingStarts(await onboardingViewer(req), req.user!.workspaceId!, getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch (err) {
    logApiError(req, 'onboarding.GET_upcoming_starts', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
});

router.get(
  '/:id',
  requirePermission('onboarding:view'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.getById(req.params["id"] as string, getDb(req), req.user!.workspaceId!);
      if (!r.success) {
        res.status(404).json(errorResponse(r.message));
        return;
      }
      const row = r.data as { userId: string; employee: { managerId: string | null } };
      if (!(await maySeeProcess(req, row))) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }
      res.json(successResponse(filterFields(r.data, onboardingReadRule(req), ONBOARDING_READ_ALWAYS_KEEP), r.message));
    } catch (err) {
      logApiError(req, 'onboarding.GET_by_id', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.get(
  '/employee/:userId',
  requirePermission('onboarding:view'),
  param('userId').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.getByUserId(req.params["userId"] as string, getDb(req), req.user!.workspaceId!);
      if (!r.success) {
        res.status(404).json(errorResponse(r.message));
        return;
      }
      const row = r.data as { userId: string; employee: { managerId: string | null } };
      if (!(await maySeeProcess(req, row))) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }
      res.json(successResponse(filterFields(r.data, onboardingReadRule(req), ONBOARDING_READ_ALWAYS_KEEP), r.message));
    } catch (err) {
      logApiError(req, 'onboarding.GET_by_user_id', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.post(
  '/',
  requirePermission('onboarding:create'),
  body('userId').notEmpty().withMessage('Choose a person'),
  body('startDate').isISO8601().withMessage('Start date must be a valid date'),
  body('targetDate').optional().isISO8601().withMessage('Target date must be a valid date'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId, startDate, targetDate, notes } = req.body;
      const initiatedById = req.user!.employeeId;
      if (!initiatedById) {
        res.status(400).json(errorResponse('An employee profile is required to initiate onboarding'));
        return;
      }
      const r = await svc.initiate(
        {
          userId,
          initiatedById,
          startDate: new Date(startDate),
          targetDate: targetDate ? new Date(targetDate) : undefined,
          notes,
          maxUsers: req.tenant!.maxUsers,
        },
        getDb(req),
        req.user!.workspaceId!,
      );
      res.status(r.success ? 201 : 400).json(
        r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
      );
    } catch (err) {
      if (sendSeatLimitError(res, err)) return;
      logApiError(req, 'onboarding.POST_initiate', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.patch(
  '/:id/status',
  requirePermission('onboarding:edit'),
  param('id').notEmpty(),
  body('status').isIn(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).withMessage('Invalid status'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await withinSeats(req, (db) => svc.updateStatus(req.params["id"] as string, req.body.status, db, req.user!.workspaceId!));
      res.status(r.success ? 200 : 404).json(
        r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
      );
    } catch (err) {
      if (sendSeatLimitError(res, err)) return;
      logApiError(req, 'onboarding.PATCH_status', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.patch(
  '/:id',
  requirePermission('onboarding:edit'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { status, startDate, targetDate, notes } = req.body;
      const current = await svc.getById(req.params['id'] as string, getDb(req), req.user!.workspaceId!);
      if (!current.success) {
        res.status(404).json(errorResponse(current.message));
        return;
      }
      const starts = new Date(startDate || current.data.startDate);
      const target = targetDate || current.data.targetDate;
      if ((startDate || targetDate) && target && new Date(target) < starts) {
        res.status(400).json(errorResponse('The target completion date cannot be before the start date'));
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
      if (startDate) dataToUpdate['startDate'] = new Date(startDate);
      if (targetDate) dataToUpdate['targetDate'] = new Date(targetDate);
      if (notes !== undefined) dataToUpdate['notes'] = notes;

      if (Object.keys(dataToUpdate).length > 0) {
        const row = await getDb(req).onboardingProcess.update({
          where: { id: req.params['id'] as string },
          data: dataToUpdate,
        });
        res.json(successResponse(row, 'Process updated'));
        return;
      }
      const existing = await svc.getById(req.params["id"] as string, getDb(req), req.user!.workspaceId!);
      res.json(successResponse(existing.data, 'Process updated'));
    } catch (err) {
      if (sendSeatLimitError(res, err)) return;
      logApiError(req, 'onboarding.PATCH_update', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.delete(
  '/:id',
  requirePermission('onboarding:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.deleteProcess(req.params["id"] as string, getDb(req), req.user!.workspaceId!);
      res.status(r.success ? 200 : 404).json(
        r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
      );
    } catch (err) {
      logApiError(req, 'onboarding.DELETE_process', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.patch(
  '/tasks/:taskId/toggle',
  // Employees and managers can complete tasks in their own process; the
  // service applies row ownership while `onboarding:edit` remains an HR path.
  requirePermission('onboarding:view'),
  param('taskId').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await withinSeats(req, (db) => svc.toggleTask(req.params["taskId"] as string, db, req.user!.workspaceId!, {
        userId: req.user!.employeeId ?? req.user!.userId,
        role: req.user!.role,
        permissions: req.userPermissions ?? req.user!.permissions,
        isSuperAdmin: req.user!.isSuperAdmin,
      }));
      if (!r.success && r.message === 'Access denied') {
        res.status(403).json(errorResponse(r.message));
        return;
      }
      res.status(r.success ? 200 : 404).json(
        r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
      );
    } catch (err) {
      if (sendSeatLimitError(res, err)) return;
      logApiError(req, 'onboarding.PATCH_task_toggle', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

export default router;
