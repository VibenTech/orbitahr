import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { body } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';

const router = Router();
router.use(authenticateToken);

function db(req: Request) {
  return req.db as any;
}
function uid(req: Request) {
  return req.user!.userId;
}
function role(req: Request): string {
  return (req.user as any)?.role ?? 'EMPLOYEE';
}

const CAN_APPROVE = ['ADMIN', 'HR', 'MANAGER'];

/** User IDs a manager may view or approve overtime for (direct reports + self). */
async function managerOvertimeUserIds(req: Request): Promise<string[]> {
  const reports = await db(req).user.findMany({
    where: { managerId: uid(req) },
    select: { id: true },
  });
  return [...reports.map((r: { id: string }) => r.id), uid(req)];
}

async function assertCanApproveAttendanceRow(req: Request, attendanceUserId: string): Promise<boolean> {
  const r = role(req);
  if (r === 'ADMIN' || r === 'HR') return true;
  if (r !== 'MANAGER') return false;
  if (attendanceUserId === uid(req)) return true;
  const report = await db(req).user.findFirst({
    where: { id: attendanceUserId, managerId: uid(req) },
    select: { id: true },
  });
  return !!report;
}

// GET /api/overtime — pending overtime records (for approvers) or own (for employees)
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = role(req);
    const isApprover = CAN_APPROVE.includes(r);
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = 50;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = { isOvertime: true };

    if (!isApprover) {
      where.userId = uid(req);
    } else {
      if (req.query.status) {
        where.approvalStatus = req.query.status;
      } else {
        where.approvalStatus = 'PENDING';
      }

      if (r === 'MANAGER') {
        const allowedIds = await managerOvertimeUserIds(req);
        const qUser = req.query.userId as string | undefined;
        if (qUser) {
          if (!allowedIds.includes(qUser)) {
            res.status(403).json({ success: false, message: 'Forbidden' });
            return;
          }
          where.userId = qUser;
        } else {
          where.userId = { in: allowedIds };
        }
      } else if (req.query.userId) {
        where.userId = req.query.userId;
      }
    }

    const [records, total] = await Promise.all([
      db(req).attendance.findMany({
        where,
        skip,
        take: limit,
        orderBy: { date: 'desc' },
        include: { user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true, department: { select: { name: true } } } } },
      }),
      db(req).attendance.count({ where }),
    ]);

    res.json({ success: true, data: records, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// GET /api/overtime/stats — summary for approvers only (managers: their team + self)
router.get('/stats', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = role(req);
    if (!CAN_APPROVE.includes(r)) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }

    const baseWhere: Record<string, unknown> = { isOvertime: true };
    if (r === 'MANAGER') {
      baseWhere.userId = { in: await managerOvertimeUserIds(req) };
    }

    const [pending, approved, rejected] = await Promise.all([
      db(req).attendance.count({ where: { ...baseWhere, approvalStatus: 'PENDING' } }),
      db(req).attendance.count({ where: { ...baseWhere, approvalStatus: 'APPROVED' } }),
      db(req).attendance.count({ where: { ...baseWhere, approvalStatus: 'REJECTED' } }),
    ]);
    res.json({ success: true, data: { pending, approved, rejected } });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// POST /api/overtime/:id/approve
router.post('/:id/approve', [body('notes').optional().isString(), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    if (!CAN_APPROVE.includes(role(req))) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    const row = await db(req).attendance.findUnique({
      where: { id: req.params.id },
      select: { userId: true, isOvertime: true },
    });
    if (!row?.isOvertime) {
      res.status(404).json({ success: false, message: 'Overtime record not found' });
      return;
    }
    if (!(await assertCanApproveAttendanceRow(req, row.userId))) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    const updated = await db(req).attendance.update({
      where: { id: req.params.id },
      data: { approvalStatus: 'APPROVED', approvedBy: uid(req), approvedAt: new Date(), approvalNotes: req.body.notes ?? null },
    });
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// POST /api/overtime/:id/reject
router.post('/:id/reject', [body('notes').optional().isString(), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    if (!CAN_APPROVE.includes(role(req))) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    const row = await db(req).attendance.findUnique({
      where: { id: req.params.id },
      select: { userId: true, isOvertime: true },
    });
    if (!row?.isOvertime) {
      res.status(404).json({ success: false, message: 'Overtime record not found' });
      return;
    }
    if (!(await assertCanApproveAttendanceRow(req, row.userId))) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    const updated = await db(req).attendance.update({
      where: { id: req.params.id },
      data: { approvalStatus: 'REJECTED', approvedBy: uid(req), approvedAt: new Date(), approvalNotes: req.body.notes ?? null },
    });
    res.json({ success: true, data: updated });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

export default router;
