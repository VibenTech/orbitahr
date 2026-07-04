import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { hasPermission } from '../utils/hasPermission';
import { body, param, query } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';
import { successionService } from '../services/successionService';

const router = Router();
router.use(authenticateToken);

function db(req: Request) {
  return req.db as any;
}
function uid(req: Request) {
  return req.user!.userId;
}

// Helper to check if requester is HR/Admin or if they are fetching their own details
function isHrOrSelf(req: Request, targetUserId: string): boolean {
  return req.user!.isSuperAdmin || hasPermission(req.user!, 'employees:edit') || uid(req) === targetUserId;
}

// ── Succession Candidates ────────────────────────────────────────────────

router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await successionService.listCandidates(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to load succession candidates'),
    });
  }
});

router.post(
  '/',
  requirePermission('employees:edit') as any,
  [
    body('positionId').isUUID(),
    body('userId').isUUID(),
    body('readiness').isIn(['READY_NOW', 'READY_WITHIN_1_YEAR', 'READY_WITHIN_2_YEARS', 'DEVELOPING']),
    body('notes').optional().isString(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        positionId: req.body.positionId as string,
        userId: req.body.userId as string,
        readiness: req.body.readiness as string,
        notes: req.body.notes,
      };
      const result = await successionService.createCandidate(data, db(req));
      if (!result.success) {
        res.status(400).json(result);
        return;
      }
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create candidate'),
      });
    }
  }
);

router.delete(
  '/:id',
  [param('id').isUUID(), validateRequest],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await successionService.deleteCandidate(req.params.id as string, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to delete candidate'),
      });
    }
  }
);

router.patch(
  '/positions/:id/criticality',
  requirePermission('employees:edit') as any,
  [
    param('id').isUUID(),
    body('isCritical').isBoolean(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await successionService.togglePositionCriticality(
        req.params.id as string,
        req.body.isCritical as boolean,
        db(req)
      );
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to update position criticality'),
      });
    }
  }
);

// ── Talent Profiles & 9-Box Grid ────────────────────────────────────────

router.get('/talent-profiles', requirePermission('employees:edit') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await successionService.listTalentProfiles(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch talent profiles'),
    });
  }
});

router.get(
  '/talent-profiles/:userId',
  [param('userId').isUUID(), validateRequest],
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!isHrOrSelf(req, req.params.userId as string)) {
        res.status(403).json({ success: false, message: 'Forbidden. You do not have access to this profile.' });
        return;
      }
      const result = await successionService.getTalentProfile(req.params.userId as string, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to fetch talent profile'),
      });
    }
  }
);

router.post(
  '/talent-profiles/:userId',
  requirePermission('employees:edit') as any,
  [
    param('userId').isUUID(),
    body('performance').isIn(['LOW', 'MEDIUM', 'HIGH']),
    body('potential').isIn(['LOW', 'MEDIUM', 'HIGH']),
    body('riskOfLeaving').isIn(['LOW', 'MEDIUM', 'HIGH']),
    body('impactOfLoss').isIn(['LOW', 'MEDIUM', 'HIGH']),
    body('notes').optional().isString(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        performance: req.body.performance as string,
        potential: req.body.potential as string,
        riskOfLeaving: req.body.riskOfLeaving as string,
        impactOfLoss: req.body.impactOfLoss as string,
        notes: req.body.notes,
      };
      const result = await successionService.upsertTalentProfile(req.params.userId as string, data, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to save talent profile'),
      });
    }
  }
);

// ── Development Plans ────────────────────────────────────────────────────

router.get(
  '/development-plans',
  [query('userId').optional().isUUID(), validateRequest],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const targetUserId = (req.query.userId as string) || undefined;
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'employees:edit');

      if (targetUserId && !isHrOrSelf(req, targetUserId)) {
        res.status(403).json({ success: false, message: 'Forbidden' });
        return;
      }

      // If user is employee and no targetUserId was queried, default list to their own only
      const resolvedUserId = isHr ? targetUserId : uid(req);

      const result = await successionService.listDevelopmentPlans(resolvedUserId, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to fetch development plans'),
      });
    }
  }
);

router.post(
  '/development-plans',
  requirePermission('employees:edit') as any,
  [
    body('userId').isUUID(),
    body('targetRole').notEmpty().isString(),
    body('notes').optional().isString(),
    body('steps').isArray({ min: 1 }),
    body('steps.*.title').notEmpty().isString(),
    body('steps.*.description').optional().isString(),
    body('steps.*.targetDate').optional().isISO8601(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        userId: req.body.userId as string,
        targetRole: req.body.targetRole as string,
        notes: req.body.notes,
        steps: req.body.steps as Array<{ title: string; description?: string; targetDate?: string }>,
      };
      const result = await successionService.createDevelopmentPlan(data, db(req));
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create development plan'),
      });
    }
  }
);

router.patch(
  '/development-plans/:id/steps/:stepId',
  [
    param('id').isUUID(),
    param('stepId').isUUID(),
    body('status').isIn(['PENDING', 'IN_PROGRESS', 'COMPLETED']),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      // Find plan first to check permissions (users can check off their own steps)
      const plan = await db(req).developmentPlan.findUnique({
        where: { id: req.params.id as string }
      });
      if (!plan) {
        res.status(404).json({ success: false, message: 'Development plan not found' });
        return;
      }
      if (!isHrOrSelf(req, plan.userId)) {
        res.status(403).json({ success: false, message: 'Forbidden' });
        return;
      }

      const result = await successionService.updateDevelopmentStep(
        req.params.id as string,
        req.params.stepId as string,
        { status: req.body.status as string },
        db(req)
      );
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to update development step'),
      });
    }
  }
);

// ── Internal Mobility ────────────────────────────────────────────────────

router.get('/mobility', requirePermission('employees:edit') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await successionService.listMobilityLogs(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch internal mobility ledger'),
    });
  }
});

router.post(
  '/mobility',
  requirePermission('employees:edit') as any,
  [
    body('userId').isUUID(),
    body('type').isIn(['PROMOTION', 'TRANSFER', 'NEW_HIRE', 'DEMOTION']),
    body('fromPosition').optional().isString(),
    body('toPosition').notEmpty().isString(),
    body('fromDept').optional().isString(),
    body('toDept').notEmpty().isString(),
    body('effectiveDate').isISO8601(),
    body('notes').optional().isString(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        userId: req.body.userId as string,
        type: req.body.type as string,
        fromPosition: req.body.fromPosition,
        toPosition: req.body.toPosition as string,
        fromDept: req.body.fromDept,
        toDept: req.body.toDept as string,
        effectiveDate: req.body.effectiveDate as string,
        notes: req.body.notes,
      };
      const result = await successionService.logMobilityEvent(data, db(req));
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to log mobility event'),
      });
    }
  }
);

// ── Analytics & ROI ──────────────────────────────────────────────────────

router.get('/analytics/roi', requirePermission('employees:edit') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await successionService.getSuccessionAnalytics(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch succession ROI stats'),
    });
  }
});

export default router;
