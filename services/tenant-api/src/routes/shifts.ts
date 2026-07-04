import { Router } from 'express';
import type { Request, Response } from 'express';
import { randomUUID } from 'crypto';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { hasPermission } from '../utils/hasPermission';
import { body, param, query } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';

const router = Router();
router.use(authenticateToken);

function db(req: Request) {
  return (req as any).db as any;
}
function uid(req: Request) {
  return req.user!.userId;
}


function parseDay(isoDate: string): Date {
  const parts = isoDate.split('-');
  if (parts.length !== 3) throw new Error('Invalid date');
  const y = parseInt(parts[0]!, 10);
  const m = parseInt(parts[1]!, 10);
  const d = parseInt(parts[2]!, 10);
  return new Date(Date.UTC(y, m - 1, d));
}

/** GET /api/shifts?weekStart=YYYY-MM-DD&userId= optional (HR only) */
router.get(
  '/',
  [query('weekStart').matches(/^\d{4}-\d{2}-\d{2}$/), validateRequest],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const weekStart = req.query.weekStart as string;
      const start = parseDay(weekStart);
      const end = new Date(start);
      end.setUTCDate(start.getUTCDate() + 6);

      let targetUserId = uid(req);
      const qUser = req.query.userId as string | undefined;
      if (qUser && (req.user!.isSuperAdmin || hasPermission(req.user!, 'attendance:view_all'))) {
        targetUserId = qUser;
      }

      const rows = await db(req).workShift.findMany({
        where: { userId: targetUserId, workDate: { gte: start, lte: end } },
        orderBy: { workDate: 'asc' },
      });
      res.json({ success: true, data: rows, meta: { weekStart, userId: targetUserId } });
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed'),
      });
    }
  },
);

router.post(
  '/',
  requirePermission('attendance:manage_rules') as any,
  [
    body('userId').notEmpty(),
    body('workDate').matches(/^\d{4}-\d{2}-\d{2}$/),
    body('startTime').matches(/^\d{2}:\d{2}$/),
    body('endTime').matches(/^\d{2}:\d{2}$/),
    body('label').optional().isString(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const day = parseDay(req.body.workDate as string);
      const row = await db(req).workShift.upsert({
        where: {
          userId_workDate: { userId: req.body.userId as string, workDate: day },
        },
        create: {
          id: randomUUID(),
          userId: req.body.userId as string,
          workDate: day,
          startTime: req.body.startTime as string,
          endTime: req.body.endTime as string,
          label: req.body.label ?? null,
        },
        update: {
          startTime: req.body.startTime as string,
          endTime: req.body.endTime as string,
          label: req.body.label ?? null,
        },
      });
      res.status(201).json({ success: true, data: row });
    } catch (e) {
      res.status(500).json({
        success: false,
        message: publicServerErrorMessage(e, 'Failed to save shift'),
      });
    }
  },
);

router.delete(
  '/:id',
  requirePermission('attendance:manage_rules') as any,
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      await db(req).workShift.delete({ where: { id: req.params.id as string } });
      res.json({ success: true, data: null });
    } catch {
      res.status(404).json({ success: false, message: 'Not found' });
    }
  },
);

export default router;
