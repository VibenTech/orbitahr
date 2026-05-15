import { Router } from 'express';
import type { Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { authenticateToken, requireHR } from '../middleware/auth';
import { body, query } from 'express-validator';
import { validateRequest } from '../middleware/validation';

const router = Router();
router.use(authenticateToken);

function db(req: Request) {
  return req.db as any;
}
function uid(req: Request) {
  return req.user!.userId;
}

function activeSurveyWhere(): Record<string, unknown> {
  return {
    isActive: true,
    OR: [{ closesAt: null }, { closesAt: { gt: new Date() } }],
  };
}

/** GET /api/pulse/current — active pulse (if any) and whether the caller already responded */
router.get('/current', async (req: Request, res: Response): Promise<void> => {
  try {
    const survey = await db(req).pulseSurvey.findFirst({
      where: activeSurveyWhere(),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        prompt: true,
        closesAt: true,
        createdAt: true,
      },
    });
    if (!survey) {
      res.json({ success: true, data: { survey: null, alreadyResponded: false } });
      return;
    }
    const existing = await db(req).pulseSurveyResponse.findUnique({
      where: { surveyId_userId: { surveyId: survey.id, userId: uid(req) } },
      select: { id: true },
    });
    res.json({
      success: true,
      data: { survey, alreadyResponded: !!existing },
    });
  } catch (e) {
    res.status(500).json({
      success: false,
      message: e instanceof Error ? e.message : 'Failed to load pulse survey',
    });
  }
});

/** POST /api/pulse/respond — submit one 0–10 score per survey */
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
      let surveyId = req.body.surveyId as string | undefined;
      if (!surveyId) {
        const s = await db(req).pulseSurvey.findFirst({
          where: activeSurveyWhere(),
          orderBy: { createdAt: 'desc' },
          select: { id: true },
        });
        if (!s) {
          res.status(400).json({ success: false, message: 'No active pulse survey' });
          return;
        }
        surveyId = s.id;
      } else {
        const s = await db(req).pulseSurvey.findFirst({
          where: { id: surveyId, ...activeSurveyWhere() },
          select: { id: true },
        });
        if (!s) {
          res.status(400).json({ success: false, message: 'Survey is not open for responses' });
          return;
        }
      }

      const row = await db(req).pulseSurveyResponse.create({
        data: {
          id: randomUUID(),
          surveyId,
          userId: uid(req),
          score: req.body.score as number,
          comment: req.body.comment ?? null,
        },
      });
      res.status(201).json({ success: true, data: row });
    } catch (e: unknown) {
      if (
        typeof e === 'object' &&
        e !== null &&
        'code' in e &&
        (e as { code?: string }).code === 'P2002')
      ) {
        res.status(409).json({ success: false, message: 'You already submitted for this survey' });
        return;
      }
      res.status(500).json({
        success: false,
        message: e instanceof Error ? e.message : 'Failed to save response',
      });
    }
  },
);

/** POST /api/pulse/surveys — HR/Admin: open a new survey (deactivates previous actives) */
router.post(
  '/surveys',
  requireHR as any,
  [
    body('title').notEmpty().isString().isLength({ max: 200 }),
    body('prompt').optional().isString().isLength({ max: 2000 }),
    body('closesAt').optional().isISO8601(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const closesAt = req.body.closesAt ? new Date(req.body.closesAt as string) : null;

      const survey = await db(req).$transaction(async (tx: any) => {
        await tx.pulseSurvey.updateMany({
          where: { isActive: true },
          data: { isActive: false },
        });
        return tx.pulseSurvey.create({
          data: {
            id: randomUUID(),
            title: req.body.title,
            prompt: req.body.prompt ?? null,
            closesAt,
            isActive: true,
            createdById: uid(req),
          },
        });
      });

      res.status(201).json({ success: true, data: survey });
    } catch (e) {
      res.status(500).json({
        success: false,
        message: e instanceof Error ? e.message : 'Failed to create survey',
      });
    }
  },
);

/** GET /api/pulse/stats — HR/Admin: eNPS breakdown for a survey (defaults to latest) */
router.get(
  '/stats',
  requireHR as any,
  [
    query('surveyId').optional().isString(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const surveyId = req.query.surveyId as string | undefined;
      const survey = surveyId
        ? await db(req).pulseSurvey.findUnique({ where: { id: surveyId } })
        : await db(req).pulseSurvey.findFirst({ orderBy: { createdAt: 'desc' } });

      if (!survey) {
        res.json({
          success: true,
          data: {
            survey: null,
            total: 0,
            promoters: 0,
            passives: 0,
            detractors: 0,
            enps: null as number | null,
          },
        });
        return;
      }

      const responses = await db(req).pulseSurveyResponse.findMany({
        where: { surveyId: survey.id },
        select: { score: true },
      });

      let promoters = 0;
      let passives = 0;
      let detractors = 0;
      for (const r of responses) {
        if (r.score >= 9) promoters += 1;
        else if (r.score >= 7) passives += 1;
        else detractors += 1;
      }
      const total = responses.length;
      const enps =
        total === 0 ? null : Math.round(((promoters - detractors) / total) * 100);

      res.json({
        success: true,
        data: {
          survey: {
            id: survey.id,
            title: survey.title,
            prompt: survey.prompt,
            isActive: survey.isActive,
            closesAt: survey.closesAt,
            createdAt: survey.createdAt,
          },
          total,
          promoters,
          passives,
          detractors,
          enps,
        },
      });
    } catch (e) {
      res.status(500).json({
        success: false,
        message: e instanceof Error ? e.message : 'Failed to load stats',
      });
    }
  },
);

export default router;
