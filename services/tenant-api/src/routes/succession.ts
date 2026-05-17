import { Router } from 'express';
import type { Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { authenticateToken, requireHR } from '../middleware/auth';
import { body, param } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';

const router = Router();

router.use(authenticateToken);
router.use(requireHR as any);

function db(req: Request) {
  return (req as any).db as any;
}

router.get('/', async (_req: Request, res: Response): Promise<void> => {
  try {
    const rows = await db(_req).successionCandidate.findMany({
      orderBy: { updatedAt: 'desc' },
      include: {
        position: { include: { department: { select: { id: true, name: true } } } },
        user: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
      },
    });
    res.json({ success: true, data: rows });
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to load succession data'),
    });
  }
});

router.post(
  '/',
  [
    body('positionId').notEmpty(),
    body('userId').notEmpty(),
    body('readiness')
      .optional()
      .isIn(['READY_NOW', 'READY_WITHIN_1_YEAR', 'READY_WITHIN_2_YEARS', 'DEVELOPING']),
    body('notes').optional().isString(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const row = await db(req).successionCandidate.create({
        data: {
          id: randomUUID(),
          positionId: req.body.positionId as string,
          userId: req.body.userId as string,
          readiness: (req.body.readiness as string | undefined) ?? 'DEVELOPING',
          notes: req.body.notes ?? null,
        },
        include: {
          position: { include: { department: true } },
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      });
      res.status(201).json({ success: true, data: row });
    } catch (e: unknown) {
      const code = typeof e === 'object' && e && 'code' in e ? (e as { code: string }).code : '';
      if (code === 'P2002') {
        res.status(409).json({ success: false, message: 'This employee is already a candidate for that position' });
        return;
      }
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to create candidate'),
      });
    }
  },
);

router.delete('/:id', param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    await db(req).successionCandidate.delete({ where: { id: req.params.id as string } });
    res.json({ success: true, data: null });
  } catch {
    res.status(404).json({ success: false, message: 'Not found' });
  }
});

export default router;
