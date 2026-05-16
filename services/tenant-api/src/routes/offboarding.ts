import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requireEmployee, requireHR } from '../middleware/auth';
import { UserRole } from '../types';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { successResponse, errorResponse } from '../utils/response';
import { OffboardingService } from '../services/offboardingService';

const router = Router();
const svc = new OffboardingService();

router.use(authenticateToken);

// List: HR/Admin sees all; employees see only their own process(es).
router.get(
  '/',
  requireEmployee,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const isHr = req.user!.role === UserRole.ADMIN || req.user!.role === UserRole.HR;
      const r = isHr
        ? await svc.list(getDb(req))
        : await svc.listForEmployee(req.user!.userId, getDb(req));
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      console.error('offboarding GET /', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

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
      const row = r.data as { userId: string };
      const isHr = req.user!.role === UserRole.ADMIN || req.user!.role === UserRole.HR;
      if (!isHr && row.userId !== req.user!.userId) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      console.error('offboarding GET /:id', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

router.post(
  '/',
  requireHR as any,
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
      console.error('offboarding POST /', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

router.patch(
  '/:id/status',
  requireHR as any,
  param('id').notEmpty(),
  body('status').isIn(['IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.updateStatus(req.params['id'] as string, req.body.status, getDb(req));
      res.status(r.success ? 200 : 404).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch (err) {
      console.error('offboarding PATCH /:id/status', err);
      res.status(500).json(errorResponse('Internal server error'));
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
        role: req.user!.role,
      });
      if (!r.success && r.message === 'Access denied') {
        res.status(403).json(errorResponse(r.message));
        return;
      }
      res.status(r.success ? 200 : 404).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch (err) {
      console.error('offboarding PATCH task toggle', err);
      res.status(500).json(errorResponse('Internal server error'));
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
      const isHr = req.user!.role === UserRole.ADMIN || req.user!.role === UserRole.HR;
      const r = await svc.submitExitInterview(
        req.params['id'] as string,
        { responses, rating, conductedById: isHr ? req.user!.userId : undefined },
        getDb(req),
        { userId: req.user!.userId, role: req.user!.role },
      );
      if (!r.success) {
        const status = r.message === 'Access denied' ? 403 : r.message === 'Process not found' ? 404 : 400;
        res.status(status).json(errorResponse(r.message));
        return;
      }
      res.json(successResponse(r.data, r.message));
    } catch (err) {
      console.error('offboarding POST exit-interview', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

export default router;
