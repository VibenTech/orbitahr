import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken } from '../middleware/auth';
import { body } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';
import {
  listOvertimeRecords,
  getOvertimeStats,
  createManualOvertimeRequest,
  cancelManualOvertimeRequest,
  approveOvertimeRecord,
  rejectOvertimeRecord,
} from '../services/overtimeService';

const router = Router();
router.use(authenticateToken);

const CAN_APPROVE = ['ADMIN', 'HR', 'MANAGER'];

function db(req: Request) {
  return req.db as any;
}
function uid(req: Request) {
  return req.user!.userId;
}
function role(req: Request): string {
  return (req.user as any)?.role ?? 'EMPLOYEE';
}

function handleServiceError(res: Response, e: unknown, fallback: string): void {
  const err = e as { statusCode?: number; message?: string };
  if (err.statusCode) {
    res.status(err.statusCode).json({ success: false, message: err.message ?? fallback });
    return;
  }
  res.status(500).json({ success: false, message: publicServerErrorMessage(e, fallback) });
}

// GET /api/overtime/stats — summary for approvers only
router.get('/stats', async (req: Request, res: Response): Promise<void> => {
  try {
    if (!CAN_APPROVE.includes(role(req))) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    const data = await getOvertimeStats(db(req), role(req), uid(req));
    res.json({ success: true, data });
  } catch (e) {
    handleServiceError(res, e, 'Failed to load stats');
  }
});

// POST /api/overtime/requests — employee manual overtime request
router.post(
  '/requests',
  [
    body('workDate')
      .notEmpty()
      .withMessage('Work date is required')
      .custom((value) => {
        const d = new Date(value);
        if (Number.isNaN(d.getTime())) throw new Error('Invalid work date');
        return true;
      }),
    body('overtimeHours').isFloat({ min: 0.1, max: 24 }).withMessage('Overtime hours must be between 0.1 and 24'),
    body('reason').isString().isLength({ min: 10, max: 2000 }).withMessage('Reason is required (10–2000 characters)'),
    body('checkInTime').optional().isISO8601(),
    body('checkOutTime').optional().isISO8601(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      const data = await createManualOvertimeRequest(db(req), uid(req), {
        workDate: req.body.workDate,
        overtimeHours: parseFloat(req.body.overtimeHours),
        reason: req.body.reason,
        checkInTime: req.body.checkInTime,
        checkOutTime: req.body.checkOutTime,
      });
      res.status(201).json({ success: true, data });
    } catch (e) {
      handleServiceError(res, e, 'Failed to create overtime request');
    }
  },
);

// DELETE /api/overtime/requests/:id — cancel own pending manual request
router.delete('/requests/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    await cancelManualOvertimeRequest(db(req), uid(req), req.params.id as string);
    res.json({ success: true, message: 'Request cancelled' });
  } catch (e) {
    handleServiceError(res, e, 'Failed to cancel request');
  }
});

// GET /api/overtime — attendance OT + manual requests (merged)
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const r = role(req);
    const isApprover = CAN_APPROVE.includes(r);
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const status = req.query.status as string | undefined;
    const filterUserId = req.query.userId as string | undefined;

    const { records, total, limit } = await listOvertimeRecords(db(req), {
      viewerId: uid(req),
      viewerRole: r,
      status,
      page,
      limit: 50,
      filterUserId,
    });

    res.json({
      success: true,
      data: records,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (e) {
    handleServiceError(res, e, 'Failed to load overtime records');
  }
});

// POST /api/overtime/:id/approve
router.post(
  '/:id/approve',
  [body('notes').optional().isString().isLength({ max: 2000 }), validateRequest],
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!CAN_APPROVE.includes(role(req))) {
        res.status(403).json({ success: false, message: 'Forbidden' });
        return;
      }
      const result = await approveOvertimeRecord(
        db(req),
        role(req),
        uid(req),
        req.params.id as string,
        req.body.notes,
      );
      res.json({ success: true, data: result.data });
    } catch (e) {
      handleServiceError(res, e, 'Failed to approve');
    }
  },
);

// POST /api/overtime/:id/reject
router.post(
  '/:id/reject',
  [body('notes').optional().isString().isLength({ max: 2000 }), validateRequest],
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!CAN_APPROVE.includes(role(req))) {
        res.status(403).json({ success: false, message: 'Forbidden' });
        return;
      }
      const result = await rejectOvertimeRecord(
        db(req),
        role(req),
        uid(req),
        req.params.id as string,
        req.body.notes,
      );
      res.json({ success: true, data: result.data });
    } catch (e) {
      handleServiceError(res, e, 'Failed to reject');
    }
  },
);

export default router;
