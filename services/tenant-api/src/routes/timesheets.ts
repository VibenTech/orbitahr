import { Router } from 'express';
import type { Request, Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { authenticateToken } from '../middleware/auth';
import { body, query } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';
import { hasPermission } from '../utils/hasPermission';

const router = Router();
router.use(authenticateToken);

function db(req: Request) { return req.db as any as PrismaClient & Record<string, any>; }
function uid(req: Request) { return req.user!.userId; }

const validateEntry = [
  body('taskId').notEmpty().withMessage('taskId required'),
  body('date').isISO8601().withMessage('date required'),
  body('hours').isFloat({ min: 0.25, max: 24 }).withMessage('hours must be 0.25–24'),
  body('description').optional().isString(),
  validateRequest,
];

// GET /api/timesheets/week?weekStart=YYYY-MM-DD — own weekly summary
router.get('/week', async (req: Request, res: Response): Promise<void> => {
  try {
    const weekStart = req.query.weekStart ? new Date(req.query.weekStart as string) : (() => {
      const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate() - d.getDay() + 1); return d;
    })();
    const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 6);

    const entries = await (db(req) as any).timeEntry.findMany({
      where: { userId: uid(req), date: { gte: weekStart, lte: weekEnd } },
      include: { task: { select: { id: true, title: true, project: { select: { id: true, name: true } } } } },
      orderBy: { date: 'asc' },
    });
    const totalHours = entries.reduce((s: number, e: any) => s + e.hours, 0);
    res.json({ success: true, data: { entries, totalHours, weekStart: weekStart.toISOString().slice(0, 10), weekEnd: weekEnd.toISOString().slice(0, 10) } });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// GET /api/timesheets/my — paginated own entries
router.get('/my', async (req: Request, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = 50;
    const skip = (page - 1) * limit;
    const [entries, total] = await Promise.all([
      (db(req) as any).timeEntry.findMany({
        where: { userId: uid(req) },
        include: { task: { select: { id: true, title: true, project: { select: { id: true, name: true } } } } },
        orderBy: { date: 'desc' },
        skip, take: limit,
      }),
      (db(req) as any).timeEntry.count({ where: { userId: uid(req) } }),
    ]);
    res.json({ success: true, data: entries, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// GET /api/timesheets/task/:taskId — all entries for a task (MANAGER/HR/ADMIN only)
router.get('/task/:taskId', async (req: Request, res: Response): Promise<void> => {
  try {
    const isManagerOrHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'attendance:view_team') || hasPermission(req.user!, 'attendance:view_all');
    if (!isManagerOrHr) {
      res.status(403).json({ success: false, message: 'Access denied' });
      return;
    }
    const entries = await (db(req) as any).timeEntry.findMany({
      where: { taskId: req.params.taskId },
      include: { user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } } },
      orderBy: { date: 'desc' },
    });
    const totalHours = entries.reduce((s: number, e: any) => s + e.hours, 0);
    res.json({ success: true, data: { entries, totalHours } });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// POST /api/timesheets — log time
router.post('/', validateEntry, async (req: Request, res: Response): Promise<void> => {
  try {
    const { taskId, date, hours, description } = req.body;
    
    // Check if task is locked for billing
    const task = await db(req).task.findUnique({ where: { id: taskId }, select: { lockedForBilling: true } });
    if (task?.lockedForBilling) {
      res.status(403).json({ success: false, message: 'Task is locked for billing' });
      return;
    }

    const entry = await (db(req) as any).timeEntry.upsert({
      where: { taskId_userId_date: { taskId, userId: uid(req), date: new Date(date) } },
      update: { hours, description },
      create: { taskId, userId: uid(req), date: new Date(date), hours, description },
      include: { task: { select: { id: true, title: true, project: { select: { id: true, name: true } } } } },
    });
    res.status(201).json({ success: true, data: entry });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// PUT /api/timesheets/:id
router.put('/:id', [body('hours').isFloat({ min: 0.25, max: 24 }), body('description').optional().isString(), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const entryId = req.params.id as string;
    const existing = await (db(req) as any).timeEntry.findUnique({
      where: { id: entryId },
      include: { task: { select: { lockedForBilling: true } } }
    });

    if (!existing) {
      res.status(404).json({ success: false, message: 'Entry not found' });
      return;
    }

    if (existing.task?.lockedForBilling) {
      res.status(403).json({ success: false, message: 'Task is locked for billing' });
      return;
    }

    const entry = await (db(req) as any).timeEntry.update({
      where: { id: entryId, userId: uid(req) },
      data: { hours: req.body.hours, description: req.body.description },
    });
    res.json({ success: true, data: entry });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// DELETE /api/timesheets/:id
router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    await (db(req) as any).timeEntry.delete({ where: { id: req.params.id, userId: uid(req) } });
    res.json({ success: true, message: 'Deleted' });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

export default router;
