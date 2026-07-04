import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { body } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';

const router = Router();
router.use(authenticateToken);

function db(req: Request) { return req.db as any; }
function uid(req: Request) { return req.user!.userId; }
function role(req: Request): string { return (req.user as any)?.role ?? 'EMPLOYEE'; }

// GET /api/leave-encashments — own requests (or all for HR/Admin)
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const isHR = ['ADMIN', 'HR'].includes(role(req));
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (!isHR) where.userId = uid(req);
    if (req.query.status) where.status = req.query.status;

    const [items, total] = await Promise.all([
      db(req).leaveEncashment.findMany({
        where, skip, take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, firstName: true, lastName: true } },
          leaveType: { select: { id: true, name: true } },
          reviewer: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      db(req).leaveEncashment.count({ where }),
    ]);
    res.json({ success: true, data: items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// POST /api/leave-encashments — employee requests encashment
router.post('/', [
  body('leaveTypeId').notEmpty(),
  body('daysRequested').isInt({ min: 1 }),
  body('amountPerDay').isFloat({ min: 0 }),
  body('notes').optional().isString(),
  validateRequest,
], async (req: Request, res: Response): Promise<void> => {
  try {
    const year = new Date().getFullYear();
    const { leaveTypeId, daysRequested, amountPerDay, notes } = req.body;

    // Verify user has enough balance
    const balance = await db(req).employeeLeaveBalance.findFirst({
      where: { userId: uid(req), leaveTypeId, year },
    });
    if (!balance || balance.remainingDays < daysRequested) {
      res.status(400).json({ success: false, message: `Insufficient balance. You have ${balance?.remainingDays ?? 0} days remaining.` });
      return;
    }

    const totalAmount = parseFloat(amountPerDay) * parseInt(daysRequested);
    const encashment = await db(req).leaveEncashment.create({
      data: { userId: uid(req), leaveTypeId, year, daysRequested: parseInt(daysRequested), amountPerDay: parseFloat(amountPerDay), totalAmount, notes: notes ?? null },
      include: { leaveType: { select: { id: true, name: true } } },
    });
    res.status(201).json({ success: true, data: encashment });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// POST /api/leave-encashments/:id/approve — HR/Admin
router.post('/:id/approve', requirePermission('leave:approve_all') as any, [body('reviewNotes').optional().isString(), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const encashment = await db(req).leaveEncashment.findUnique({ where: { id: req.params.id } });
    if (!encashment) { res.status(404).json({ success: false, message: 'Not found' }); return; }

    // Deduct from leave balance
    await db(req).employeeLeaveBalance.updateMany({
      where: { userId: encashment.userId, leaveTypeId: encashment.leaveTypeId, year: encashment.year },
      data: {
        usedDays: { increment: encashment.daysRequested },
        remainingDays: { decrement: encashment.daysRequested },
      },
    });

    const updated = await db(req).leaveEncashment.update({
      where: { id: req.params.id },
      data: { status: 'APPROVED', reviewedById: uid(req), reviewedAt: new Date(), reviewNotes: req.body.reviewNotes ?? null },
    });
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// POST /api/leave-encashments/:id/reject — HR/Admin
router.post('/:id/reject', requirePermission('leave:approve_all') as any, [body('reviewNotes').optional().isString(), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const updated = await db(req).leaveEncashment.update({
      where: { id: req.params.id },
      data: { status: 'REJECTED', reviewedById: uid(req), reviewedAt: new Date(), reviewNotes: req.body.reviewNotes ?? null },
    });
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// DELETE /api/leave-encashments/:id — employee can delete own PENDING request
router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const enc = await db(req).leaveEncashment.findUnique({ where: { id: req.params.id } });
    if (!enc || enc.userId !== uid(req) || enc.status !== 'PENDING') { res.status(403).json({ success: false, message: 'Forbidden' }); return; }
    await db(req).leaveEncashment.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Request cancelled' });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

export default router;
