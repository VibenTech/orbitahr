import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requireHR } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { successResponse, errorResponse } from '../utils/response';
import { BenefitService } from '../services/benefitService';

const router = Router();
const svc = new BenefitService();

router.use(authenticateToken);

// List all plans (all roles)
router.get('/plans', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.listPlans(getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// List plans with my enrollment status
router.get('/plans/me', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.listPlansWithEnrollment(req.user!.userId, getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// Create plan (HR/ADMIN only)
router.post(
  '/plans',
  requireHR as any,
  body('name').notEmpty().trim(),
  body('type').isIn(['HEALTH', 'DENTAL', 'VISION', 'PENSION', 'LIFE_INSURANCE', 'OTHER']),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.createPlan(req.body, getDb(req));
      res.status(r.success ? 201 : 400).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// Update plan (HR/ADMIN only)
router.patch(
  '/plans/:id',
  requireHR as any,
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.updatePlan(req.params['id'] as string, req.body, getDb(req));
      res.status(r.success ? 200 : 404).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// Delete plan (HR/ADMIN only)
router.delete(
  '/plans/:id',
  requireHR as any,
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.deletePlan(req.params['id'] as string, getDb(req));
      res.status(r.success ? 200 : 404).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// Enroll / update enrollment (any authenticated user for own; HR can do any)
router.post(
  '/enroll',
  body('planId').notEmpty(),
  body('status').isIn(['ACTIVE', 'WAIVED', 'PENDING']),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { planId, status, userId: bodyUserId } = req.body;
      const role = req.user!.role;
      const userId = (role === 'ADMIN' || role === 'HR') && bodyUserId ? bodyUserId : req.user!.userId;
      const r = await svc.enroll(userId, planId, status, getDb(req));
      res.status(r.success ? 200 : 400).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// List enrollments (HR/ADMIN: all; others: own only)
router.get('/enrollments', async (req: Request, res: Response): Promise<void> => {
  try {
    const role = req.user!.role;
    const isHrAdmin = role === 'ADMIN' || role === 'HR';
    const userId = isHrAdmin ? (req.query['userId'] as string | undefined) : req.user!.userId;
    const r = await svc.listEnrollments(userId, getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

export default router;
