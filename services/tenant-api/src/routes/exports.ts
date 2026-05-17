import { Router } from 'express';
import type { Request, Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { authenticateToken, requireHR } from '../middleware/auth';
import * as exportService from '../services/exportService';
import { publicServerErrorMessage } from '../utils/publicError';

const router = Router();

function getDb(req: Request): PrismaClient {
  return req.db as PrismaClient;
}

function getFormat(req: Request): 'csv' | 'pdf' {
  const f = req.query.format as string;
  return f === 'pdf' ? 'pdf' : 'csv';
}

/**
 * @swagger
 * /api/exports/employees:
 *   get:
 *     summary: Export employee list as CSV or PDF (HR/Admin)
 *     tags: [Exports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: format
 *         schema:
 *           type: string
 *           enum: [csv, pdf]
 *           default: csv
 *     responses:
 *       200:
 *         description: File download
 */
router.get('/employees', authenticateToken, requireHR as any, async (req: Request, res: Response): Promise<void> => {
  try {
    await exportService.exportEmployees(getFormat(req), res, getDb(req));
  } catch (err) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Export failed') });
  }
});

/**
 * @swagger
 * /api/exports/payroll:
 *   get:
 *     summary: Export payroll records as CSV or PDF (HR/Admin)
 *     tags: [Exports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: format
 *         schema:
 *           type: string
 *           enum: [csv, pdf]
 *           default: csv
 *       - in: query
 *         name: month
 *         schema:
 *           type: integer
 *       - in: query
 *         name: year
 *         schema:
 *           type: integer
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: File download
 */
router.get('/payroll', authenticateToken, requireHR as any, async (req: Request, res: Response): Promise<void> => {
  try {
    await exportService.exportPayroll(getFormat(req), res, getDb(req), {
      month: req.query.month ? parseInt(req.query.month as string) : undefined,
      year: req.query.year ? parseInt(req.query.year as string) : undefined,
      userId: req.query.userId as string | undefined,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(err, 'Export failed') });
  }
});

/**
 * @swagger
 * /api/exports/attendance:
 *   get:
 *     summary: Export attendance records as CSV or PDF (HR/Admin)
 *     tags: [Exports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: format
 *         schema:
 *           type: string
 *           enum: [csv, pdf]
 *           default: csv
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: File download
 */
router.get('/attendance', authenticateToken, requireHR as any, async (req: Request, res: Response): Promise<void> => {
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

/**
 * @swagger
 * /api/exports/leave:
 *   get:
 *     summary: Export leave requests as CSV or PDF (HR/Admin)
 *     tags: [Exports]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: format
 *         schema:
 *           type: string
 *           enum: [csv, pdf]
 *           default: csv
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: File download
 */
router.get('/leave', authenticateToken, requireHR as any, async (req: Request, res: Response): Promise<void> => {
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
