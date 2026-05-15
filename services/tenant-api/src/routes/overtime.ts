import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { body } from 'express-validator';
import { validateRequest } from '../middleware/validation';

const router = Router();
router.use(authenticateToken);

function db(req: Request) { return req.db as any; }
function uid(req: Request) { return req.user!.userId; }
function role(req: Request): string { return (req.user as any)?.role ?? 'EMPLOYEE'; }

const CAN_APPROVE = ['ADMIN', 'HR', 'MANAGER'];

// GET /api/overtime — pending overtime records (for approvers) or own (for employees)
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const isApprover = CAN_APPROVE.includes(role(req));
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = 50;
    const skip = (page - 1) * limit;

    const where: any = { isOvertime: true };
    if (!isApprover) {
      where.userId = uid(req);
    } else if (req.query.status) {
      where.approvalStatus = req.query.status;
    } else {
      where.approvalStatus = 'PENDING';
    }
    if (req.query.userId) where.userId = req.query.userId;

    const [records, total] = await Promise.all([
      db(req).attendance.findMany({
        where, skip, take: limit,
        orderBy: { date: 'desc' },
        include: { user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true, department: { select: { name: true } } } } },
      }),
      db(req).attendance.count({ where }),
    ]);

    res.json({ success: true, data: records, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// POST /api/overtime/:id/approve
router.post('/:id/approve', [body('notes').optional().isString(), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    if (!CAN_APPROVE.includes(role(req))) { res.status(403).json({ success: false, message: 'Forbidden' }); return; }
    const updated = await db(req).attendance.update({
      where: { id: req.params.id },
      data: { approvalStatus: 'APPROVED', approvedBy: uid(req), approvedAt: new Date(), approvalNotes: req.body.notes ?? null },
    });
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// POST /api/overtime/:id/reject
router.post('/:id/reject', [body('notes').optional().isString(), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    if (!CAN_APPROVE.includes(role(req))) { res.status(403).json({ success: false, message: 'Forbidden' }); return; }
    const updated = await db(req).attendance.update({
      where: { id: req.params.id },
      data: { approvalStatus: 'REJECTED', approvedBy: uid(req), approvedAt: new Date(), approvalNotes: req.body.notes ?? null },
    });
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

// GET /api/overtime/stats — summary for approvers
router.get('/stats', async (req: Request, res: Response): Promise<void> => {
  try {
    const [pending, approved, rejected] = await Promise.all([
      db(req).attendance.count({ where: { isOvertime: true, approvalStatus: 'PENDING' } }),
      db(req).attendance.count({ where: { isOvertime: true, approvalStatus: 'APPROVED' } }),
      db(req).attendance.count({ where: { isOvertime: true, approvalStatus: 'REJECTED' } }),
    ]);
    res.json({ success: true, data: { pending, approved, rejected } });
  } catch (e) {
    res.status(500).json({ success: false, message: e instanceof Error ? e.message : 'Failed' });
  }
});

export default router;
