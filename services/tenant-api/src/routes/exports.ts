import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import * as exportService from '../services/exportService';
import { publicServerErrorMessage } from '../utils/publicError';
import { getDb } from '../utils/getDb';

const router = Router();

function getFormat(req: Request): 'csv' | 'pdf' {
  const f = req.query.format as string;
  return f === 'pdf' ? 'pdf' : 'csv';
}


router.get('/employees', authenticateToken, requirePermission('employee:export') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    await exportService.exportEmployees(getFormat(req), res, getDb(req));
  } catch (err) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Export failed') });
  }
});


// Payroll export lives on the payroll router now: GET /api/payroll/:id/export.
// It is row-scoped and field-redacted, which this legacy router was not — and
// it queries the current schema (PayrollRun/PayrollItem) rather than the
// long-removed `Payroll` model this handler was written against.


router.get('/attendance', authenticateToken, requirePermission('attendance:view_all') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    await exportService.exportAttendance(getFormat(req), res, getDb(req), {
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined,
      userId: req.query.userId as string | undefined,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Export failed') });
  }
});


router.get('/leave', authenticateToken, requirePermission('leave:view_all') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    await exportService.exportLeave(getFormat(req), res, getDb(req), {
      startDate: req.query.startDate as string | undefined,
      endDate: req.query.endDate as string | undefined,
      userId: req.query.userId as string | undefined,
      status: req.query.status as string | undefined,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Export failed') });
  }
});

export default router;
