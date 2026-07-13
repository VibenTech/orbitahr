import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { hasPermission } from '../utils/hasPermission';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { OffboardingService } from '../services/offboardingService';

const router = Router();
const svc = new OffboardingService();

router.use(authenticateToken);

// List: HR/Admin — all; Manager — direct reports; Employee — own process(es).
router.get(
  '/',
  requirePermission('offboarding:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'offboarding:edit');
      const isManager = hasPermission(req.user!, 'team:view');
      const limitRaw = parseInt(String(req.query['limit'] ?? ''), 10);
      const take = Number.isFinite(limitRaw) ? Math.min(100, limitRaw) : undefined;
      const r = isHr
        ? await svc.list(getDb(req), { take })
        : isManager
          ? await svc.listForManager(req.user!.userId, getDb(req), { take })
          : await svc.listForEmployee(req.user!.userId, getDb(req), { take });
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      logApiError(req, 'offboarding.GET_list', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.get('/exit-interviews', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.listExitInterviews(getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch (err) {
    logApiError(req, 'offboarding.GET_exit_interviews', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
});

router.get('/retention-risk', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.getRetentionRisk(getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch (err) {
    logApiError(req, 'offboarding.GET_retention_risk', err);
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
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'offboarding:edit');
      const isSelf = row.userId === req.user!.userId;
      const isManager = row.employee?.managerId === req.user!.userId;
      if (!isHr && !isSelf && !isManager) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      logApiError(req, 'offboarding.GET_by_id', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

router.post(
  '/',
  requirePermission('offboarding:create'),
  body('userId').notEmpty(),
  body('reason').notEmpty(),
  body('lastWorkingDate').isISO8601(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId, reason, lastWorkingDate, notes } = req.body;
      const r = await svc.initiate(
        { userId, initiatedById: req.user!.userId, reason, lastWorkingDate: new Date(lastWorkingDate), notes },
        getDb(req),
      );
      res.status(r.success ? 201 : 400).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch (err) {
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
      const r = await svc.updateStatus(req.params['id'] as string, req.body.status, getDb(req));
      res.status(r.success ? 200 : 404).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch (err) {
      logApiError(req, 'offboarding.PATCH_status', err);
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
      const r = await svc.completeTask(req.params['taskId'] as string, getDb(req), {
        userId: req.user!.userId,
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
      const { responses, rating } = req.body;
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'offboarding:edit');
      const r = await svc.submitExitInterview(
        req.params['id'] as string,
        { responses, rating, conductedById: isHr ? req.user!.userId : undefined },
        getDb(req),
        { userId: req.user!.userId, permissions: req.userPermissions, isSuperAdmin: req.user!.isSuperAdmin },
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
