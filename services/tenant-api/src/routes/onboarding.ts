import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { hasPermission } from '../utils/hasPermission';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { OnboardingService } from '../services/onboardingService';

const router = Router();
const svc = new OnboardingService();

router.use(authenticateToken);

// List: HR/Admin — all; Manager — direct reports; Employee — own process.
router.get(
  '/',
  requirePermission('onboarding:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'employee:create') || hasPermission(req.user!, 'employee:edit');
      const isManager = hasPermission(req.user!, 'team:view');
      const r = isHr
        ? await svc.list(getDb(req))
        : isManager
          ? await svc.listForManager(req.user!.userId, getDb(req))
          : await svc.listForEmployee(req.user!.userId, getDb(req));
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      logApiError(req, 'onboarding.GET_list', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.get('/templates', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.listTemplates(getDb(req), req.user!.workspaceId);
    res.json(successResponse(r.data, r.message));
  } catch (err) {
    logApiError(req, 'onboarding.GET_templates', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
});

router.get('/today-tasks', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.getTodayTasks(getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch (err) {
    logApiError(req, 'onboarding.GET_today_tasks', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
});

router.get('/upcoming-starts', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.getUpcomingStarts(getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch (err) {
    logApiError(req, 'onboarding.GET_upcoming_starts', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
});

router.get(
  '/:id',
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.getById(req.params['id'] as string, getDb(req));
      if (!r.success) {
        res.status(404).json(errorResponse(r.message));
        return;
      }
      const row = r.data as { userId: string; employee: { managerId: string | null } };
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'employee:create') || hasPermission(req.user!, 'employee:edit');
      const isSelf = row.userId === req.user!.userId;
      const isManager = row.employee?.managerId === req.user!.userId;
      if (!isHr && !isSelf && !isManager) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      logApiError(req, 'onboarding.GET_by_id', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.get(
  '/employee/:userId',
  param('userId').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.getByUserId(req.params['userId'] as string, getDb(req));
      if (!r.success) {
        res.status(404).json(errorResponse(r.message));
        return;
      }
      const row = r.data as { userId: string; employee: { managerId: string | null } };
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'employee:create') || hasPermission(req.user!, 'employee:edit');
      const isSelf = row.userId === req.user!.userId;
      const isManager = row.employee?.managerId === req.user!.userId;
      if (!isHr && !isSelf && !isManager) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      logApiError(req, 'onboarding.GET_by_user_id', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.post(
  '/',
  requirePermission('onboarding:create'),
  body('userId').notEmpty().withMessage('userId is required'),
  body('startDate').isISO8601().withMessage('startDate must be a valid date'),
  body('targetDate').optional().isISO8601().withMessage('targetDate must be a valid date'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId, startDate, targetDate, notes } = req.body;
      const r = await svc.initiate(
        {
          userId,
          initiatedById: req.user!.userId,
          startDate: new Date(startDate),
          targetDate: targetDate ? new Date(targetDate) : undefined,
          notes,
        },
        getDb(req),
      );
      res.status(r.success ? 201 : 400).json(
        r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
      );
    } catch (err) {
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
      const r = await svc.updateStatus(req.params['id'] as string, req.body.status, getDb(req));
      res.status(r.success ? 200 : 404).json(
        r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
      );
    } catch (err) {
      logApiError(req, 'onboarding.PATCH_status', err);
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
      const r = await svc.toggleTask(req.params['taskId'] as string, getDb(req), {
        userId: req.user!.userId,
        role: req.user!.role,
      });
      if (!r.success && r.message === 'Access denied') {
        res.status(403).json(errorResponse(r.message));
        return;
      }
      res.status(r.success ? 200 : 404).json(
        r.success ? successResponse(r.data, r.message) : errorResponse(r.message),
      );
    } catch (err) {
      logApiError(req, 'onboarding.PATCH_task_toggle', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

export default router;
