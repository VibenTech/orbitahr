import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { body, query } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';
import { pulseService } from '../services/pulseService';

const router = Router();
router.use(authenticateToken);

function db(req: Request) {
  return req.db as any;
}
function uid(req: Request) {
  return req.user!.userId;
}

router.get('/current', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await pulseService.getCurrentForUser(db(req), uid(req));
    res.json({ success: true, data });
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to load pulse survey'),
    });
  }
});

router.post(
  '/respond',
  [
    body('score').isInt({ min: 0, max: 10 }),
    body('comment').optional().isString().isLength({ max: 4000 }),
    body('surveyId').optional().isString(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const resolved = await pulseService.resolveSurveyIdForResponse(db(req), req.body.surveyId as string | undefined);
      if ('error' in resolved) {
        res
          .status(400)
          .json({
            success: false,
            message: resolved.error === 'no_active' ? 'No active pulse survey' : 'Survey is not open for responses',
          });
        return;
      }

      const row = await pulseService.createResponse(
        db(req),
        resolved.surveyId,
        uid(req),
        req.body.score as number,
        req.body.comment ?? null,
      );
      res.status(201).json({ success: true, data: row });
    } catch (e: unknown) {
      if (
        typeof e === 'object' &&
        e !== null &&
        'code' in e &&
        (e as { code?: string }).code === 'P2002'
      ) {
        res.status(409).json({ success: false, message: 'You already submitted for this survey' });
        return;
      }
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to save response'),
      });
    }
  },
);

router.post(
  '/surveys',
  requirePermission('employees:edit') as any,
  [
    body('title').notEmpty().isString().isLength({ max: 200 }),
    body('prompt').optional().isString().isLength({ max: 2000 }),
    body('closesAt').optional().isISO8601(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const closesAt = req.body.closesAt ? new Date(req.body.closesAt as string) : null;
      const survey = await pulseService.openSurvey(db(req), {
        createdById: uid(req),
        title: req.body.title,
        prompt: req.body.prompt ?? null,
        closesAt,
      });
      res.status(201).json({ success: true, data: survey });
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create survey'),
      });
    }
  },
);

router.get(
  '/stats',
  requirePermission('employees:edit') as any,
  [query('surveyId').optional().isString(), validateRequest],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = await pulseService.getSurveyStats(db(req), req.query.surveyId as string | undefined);
      res.json({ success: true, data });
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to load stats'),
      });
    }
  },
);

export default router;
