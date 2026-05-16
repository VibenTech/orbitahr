import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requireHR } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { successResponse, errorResponse } from '../utils/response';
import { OffboardingService } from '../services/offboardingService';

const router = Router();
const svc = new OffboardingService();

router.use(authenticateToken);

// List all offboarding processes (ADMIN/HR only)
router.get(
  '/',
  requireHR as any,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.list(getDb(req));
      res.json(successResponse(r.data, r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// Get single process
router.get(
  '/:id',
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.getById(req.params['id'] as string, getDb(req));
      res.status(r.success ? 200 : 404).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// Initiate offboarding (ADMIN/HR only)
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
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// Update process status (ADMIN/HR only)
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
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// Toggle task completion
router.patch(
  '/tasks/:taskId/toggle',
  param('taskId').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.completeTask(req.params['taskId'] as string, getDb(req));
      res.status(r.success ? 200 : 404).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// Submit / update exit interview
router.post(
  '/:id/exit-interview',
  param('id').notEmpty(),
  body('responses').isObject(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { responses, rating } = req.body;
      const r = await svc.submitExitInterview(
        req.params['id'] as string,
        { responses, rating, conductedById: req.user!.userId },
        getDb(req),
      );
      res.status(r.success ? 200 : 400).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

export default router;
