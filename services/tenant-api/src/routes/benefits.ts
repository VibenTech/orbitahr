import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param, query } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { hasPermission } from '../utils/hasPermission';
import { successResponse, errorResponse } from '../utils/response';
import { BenefitService } from '../services/benefitService';

const router = Router();
const svc = new BenefitService();

router.use(authenticateToken);

// ── List all plans (all roles)
router.get('/plans', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.listPlans(getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── List plans with my enrollment status
router.get('/plans/me', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.listPlansWithEnrollment(req.user!.userId, getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── Create plan (HR/ADMIN only)
router.post(
  '/plans',
  requirePermission('employees:edit') as any,
  body('name').notEmpty().trim(),
  body('type').isIn([
    'HEALTH',
    'DENTAL',
    'VISION',
    'PENSION',
    'LIFE_INSURANCE',
    'HSA',
    'FSA',
    'RETIREMENT_401K',
    'COBRA',
    'OTHER',
  ]),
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

// ── Update plan (HR/ADMIN only)
router.patch(
  '/plans/:id',
  requirePermission('employees:edit') as any,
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

// ── Delete plan (HR/ADMIN only)
router.delete(
  '/plans/:id',
  requirePermission('employees:edit') as any,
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

// ── Enroll / update enrollment (any authenticated user for own; HR can do any)
router.post(
  '/enroll',
  body('planId').notEmpty(),
  body('status').isIn(['ACTIVE', 'WAIVED', 'PENDING', 'CANCELLED']),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        planId,
        status,
        userId: bodyUserId,
        coverageLevel,
        contributionAmount,
        startDate,
        endDate,
        metadata,
      } = req.body;
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'employees:edit');
      const userId = isHr && bodyUserId ? bodyUserId : req.user!.userId;
      const start = startDate ? new Date(startDate) : undefined;
      const end = endDate ? new Date(endDate) : undefined;

      const r = await svc.enroll(
        userId,
        planId,
        status,
        coverageLevel,
        contributionAmount ? Number(contributionAmount) : undefined,
        start,
        end,
        metadata,
        getDb(req),
      );
      res.status(r.success ? 200 : 400).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── List enrollments (HR/ADMIN: all; others: own only)
router.get('/enrollments', async (req: Request, res: Response): Promise<void> => {
  try {
    const isHrAdmin = req.user!.isSuperAdmin || hasPermission(req.user!, 'employees:edit');
    const userId = isHrAdmin ? (req.query['userId'] as string | undefined) : req.user!.userId;
    const r = await svc.listEnrollments(userId, getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── Open Enrollment (Active Period)
router.get('/open-enrollment', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.getActiveOpenEnrollment(getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

router.post(
  '/open-enrollment',
  requirePermission('employees:edit') as any,
  body('name').notEmpty().trim(),
  body('startDate').isISO8601(),
  body('endDate').isISO8601(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.createOpenEnrollment(
        {
          name: req.body.name,
          startDate: new Date(req.body.startDate),
          endDate: new Date(req.body.endDate),
          isActive: req.body.isActive,
        },
        getDb(req),
      );
      res.status(r.success ? 201 : 400).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── COBRA continuation records (HR/ADMIN only)
router.get('/cobra', requirePermission('employees:edit') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.listCobraRecords(getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

router.patch(
  '/cobra/:id',
  requirePermission('employees:edit') as any,
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data: any = {};
      if (req.body.status) data.status = req.body.status;
      if (req.body.premium) data.premium = Number(req.body.premium);
      if (req.body.coverageStart) data.coverageStart = new Date(req.body.coverageStart);
      if (req.body.coverageEnd) data.coverageEnd = new Date(req.body.coverageEnd);
      if (req.body.noticeSentAt) data.noticeSentAt = new Date(req.body.noticeSentAt);
      if (req.body.electedAt) data.electedAt = new Date(req.body.electedAt);

      const r = await svc.updateCobraRecord(req.params['id'] as string, data, getDb(req));
      res.status(r.success ? 200 : 404).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── ACA compliance reporting (HR/ADMIN only)
router.get('/aca', requirePermission('employees:edit') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.listAcaReports(getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

router.post(
  '/aca/generate',
  requirePermission('employees:edit') as any,
  body('year').isInt({ min: 2020, max: 2100 }),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.generateAcaReport(Number(req.body.year), getDb(req));
      res.status(r.success ? 200 : 400).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── Carrier Integrations (HR/ADMIN only)
router.get('/carriers', requirePermission('employees:edit') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.listCarrierIntegrations(getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

router.post(
  '/carriers',
  requirePermission('employees:edit') as any,
  body('carrierName').notEmpty().trim(),
  body('planType').isIn([
    'HEALTH',
    'DENTAL',
    'VISION',
    'PENSION',
    'LIFE_INSURANCE',
    'HSA',
    'FSA',
    'RETIREMENT_401K',
    'COBRA',
    'OTHER',
  ]),
  body('syncInterval').isIn(['DAILY', 'WEEKLY', 'MANUAL']),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.createCarrierIntegration(req.body, getDb(req));
      res.status(r.success ? 201 : 400).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

router.post(
  '/carriers/:id/sync',
  requirePermission('employees:edit') as any,
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const r = await svc.syncCarrier(req.params['id'] as string, getDb(req));
      res.status(r.success ? 200 : 400).json(r.success ? successResponse(r.data, r.message) : errorResponse(r.message));
    } catch {
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── Cost Analysis Analytics (HR/ADMIN only)
router.get('/analytics/cost', requirePermission('employees:edit') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const r = await svc.getCostAnalytics(getDb(req));
    res.json(successResponse(r.data, r.message));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

export default router;
