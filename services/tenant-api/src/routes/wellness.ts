import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { body, param } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';
import { wellnessService } from '../services/wellnessService';

const router = Router();
router.use(authenticateToken);

function db(req: Request) {
  return req.db as any;
}
function uid(req: Request) {
  return req.user!.userId;
}

// ── Wellness Programs ───────────────────────────────────────────────────

router.get('/programs', async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await wellnessService.listPrograms(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch wellness programs'),
    });
  }
});

router.post(
  '/programs',
  requirePermission('employees:edit') as any,
  [
    body('title').notEmpty().isString().isLength({ max: 200 }),
    body('description').optional().isString(),
    body('category').notEmpty().isString(),
    body('startDate').optional().isISO8601(),
    body('endDate').optional().isISO8601(),
    body('resources').optional(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        title: req.body.title,
        description: req.body.description,
        category: req.body.category,
        startDate: req.body.startDate ? new Date(req.body.startDate as string) : undefined,
        endDate: req.body.endDate ? new Date(req.body.endDate as string) : undefined,
        resources: req.body.resources,
      };
      const result = await wellnessService.createProgram(data, db(req));
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create wellness program'),
      });
    }
  }
);

router.patch(
  '/programs/:id',
  requirePermission('employees:edit') as any,
  [
    param('id').isUUID(),
    body('title').optional().isString().isLength({ max: 200 }),
    body('description').optional().isString(),
    body('category').optional().isString(),
    body('startDate').optional().isISO8601(),
    body('endDate').optional().isISO8601(),
    body('isActive').optional().isBoolean(),
    body('resources').optional(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data: any = {};
      if (req.body.title !== undefined) data.title = req.body.title;
      if (req.body.description !== undefined) data.description = req.body.description;
      if (req.body.category !== undefined) data.category = req.body.category;
      if (req.body.startDate !== undefined) data.startDate = req.body.startDate ? new Date(req.body.startDate as string) : null;
      if (req.body.endDate !== undefined) data.endDate = req.body.endDate ? new Date(req.body.endDate as string) : null;
      if (req.body.isActive !== undefined) data.isActive = req.body.isActive;
      if (req.body.resources !== undefined) data.resources = req.body.resources;

      const result = await wellnessService.updateProgram(req.params.id as string, data, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to update wellness program'),
      });
    }
  }
);

router.delete(
  '/programs/:id',
  requirePermission('employees:edit') as any,
  [param('id').isUUID(), validateRequest],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await wellnessService.deleteProgram(req.params.id as string, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to delete wellness program'),
      });
    }
  }
);

// ── Wellness Challenges ──────────────────────────────────────────────────

router.get('/challenges', async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await wellnessService.listChallenges(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch wellness challenges'),
    });
  }
});

router.get('/challenges/user', async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await wellnessService.listChallengesWithUserStatus(uid(req), db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch user wellness challenges'),
    });
  }
});

router.post(
  '/challenges',
  requirePermission('employees:edit') as any,
  [
    body('programId').isUUID(),
    body('title').notEmpty().isString().isLength({ max: 200 }),
    body('description').optional().isString(),
    body('type').notEmpty().isString(),
    body('targetValue').isNumeric(),
    body('unit').notEmpty().isString(),
    body('startDate').isISO8601(),
    body('endDate').isISO8601(),
    body('rewardPoints').optional().isInt({ min: 0 }),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        programId: req.body.programId,
        title: req.body.title,
        description: req.body.description,
        type: req.body.type,
        targetValue: Number(req.body.targetValue),
        unit: req.body.unit,
        startDate: new Date(req.body.startDate as string),
        endDate: new Date(req.body.endDate as string),
        rewardPoints: req.body.rewardPoints !== undefined ? Number(req.body.rewardPoints) : undefined,
      };
      const result = await wellnessService.createChallenge(data, db(req));
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create challenge'),
      });
    }
  }
);

router.post(
  '/challenges/:id/join',
  [param('id').isUUID(), validateRequest],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await wellnessService.joinChallenge(req.params.id as string, uid(req), db(req));
      if (!result.success) {
        res.status(400).json(result);
        return;
      }
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to join challenge'),
      });
    }
  }
);

router.post(
  '/challenges/:id/progress',
  [
    param('id').isUUID(),
    body('progressValue').isNumeric(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await wellnessService.logChallengeProgress(
        req.params.id as string,
        uid(req),
        Number(req.body.progressValue),
        db(req)
      );
      if (!result.success) {
        res.status(400).json(result);
        return;
      }
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to log challenge progress'),
      });
    }
  }
);

router.get(
  '/challenges/:id/leaderboard',
  [param('id').isUUID(), validateRequest],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await wellnessService.getChallengeLeaderboard(req.params.id as string, db(req));
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to fetch leaderboard'),
      });
    }
  }
);

// ── Personal Goals ───────────────────────────────────────────────────────

router.get('/goals', async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await wellnessService.listGoals(uid(req), db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch personal goals'),
    });
  }
});

router.post(
  '/goals',
  [
    body('title').notEmpty().isString().isLength({ max: 200 }),
    body('type').notEmpty().isString(),
    body('targetValue').isNumeric(),
    body('unit').notEmpty().isString(),
    body('startDate').isISO8601(),
    body('endDate').isISO8601(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        userId: uid(req),
        title: req.body.title,
        type: req.body.type,
        targetValue: Number(req.body.targetValue),
        unit: req.body.unit,
        startDate: new Date(req.body.startDate as string),
        endDate: new Date(req.body.endDate as string),
      };
      const result = await wellnessService.createGoal(data, db(req));
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create goal'),
      });
    }
  }
);

router.patch(
  '/goals/:id',
  [
    param('id').isUUID(),
    body('currentValue').isNumeric(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await wellnessService.updateGoalProgress(
        req.params.id as string,
        Number(req.body.currentValue),
        db(req)
      );
      if (!result.success) {
        res.status(400).json(result);
        return;
      }
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to update goal progress'),
      });
    }
  }
);

// ── Wellness Surveys ────────────────────────────────────────────────────

router.get('/surveys', requirePermission('employees:edit') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await wellnessService.listSurveys(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch surveys'),
    });
  }
});

router.get('/surveys/user', async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await wellnessService.listSurveysWithUserStatus(uid(req), db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch user surveys'),
    });
  }
});

router.post(
  '/surveys',
  requirePermission('employees:edit') as any,
  [
    body('title').notEmpty().isString().isLength({ max: 200 }),
    body('description').optional().isString(),
    body('questions').isArray(),
    body('isAnonymous').optional().isBoolean(),
    body('closesAt').optional().isISO8601(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = {
        title: req.body.title,
        description: req.body.description,
        questions: req.body.questions,
        isAnonymous: req.body.isAnonymous,
        closesAt: req.body.closesAt ? new Date(req.body.closesAt as string) : undefined,
      };
      const result = await wellnessService.createSurvey(data, db(req));
      res.status(201).json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create wellness survey'),
      });
    }
  }
);

router.post(
  '/surveys/:id/respond',
  [
    param('id').isUUID(),
    body('answers').notEmpty(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await wellnessService.submitSurveyResponse(
        req.params.id as string,
        uid(req),
        req.body.answers,
        db(req)
      );
      if (!result.success) {
        res.status(400).json(result);
        return;
      }
      res.json(result);
    } catch (e: unknown) {
      if (
        typeof e === 'object' &&
        e !== null &&
        'code' in e &&
        (e as { code?: string }).code === 'P2002'
      ) {
        res.status(409).json({ success: false, message: 'You already submitted a response for this survey' });
        return;
      }
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to submit response'),
      });
    }
  }
);

router.get(
  '/surveys/:id/analytics',
  requirePermission('employees:edit') as any,
  [param('id').isUUID(), validateRequest],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await wellnessService.getSurveyAnalytics(req.params.id as string, db(req));
      if (!result.success) {
        res.status(400).json(result);
        return;
      }
      res.json(result);
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to fetch survey analytics'),
      });
    }
  }
);

// ── Wellness ROI Analysis ──────────────────────────────────────────────

router.get('/analytics/roi', requirePermission('employees:edit') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await wellnessService.getWellnessRoi(db(req));
    res.json(result);
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch wellness ROI analysis'),
    });
  }
});

export default router;
