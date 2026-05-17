import { Router } from 'express';
import type { Request, Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { authenticateToken, requireHR } from '../middleware/auth';
import { query, validationResult } from 'express-validator';
import { publicServerErrorMessage } from '../utils/publicError';

const router = Router();

function getDb(req: Request): PrismaClient {
  return req.db as PrismaClient;
}

/**
 * @swagger
 * /api/audit-logs:
 *   get:
 *     summary: Get paginated audit log (Admin and HR)
 *     tags: [AuditLog]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: entity
 *         schema:
 *           type: string
 *       - in: query
 *         name: action
 *         schema:
 *           type: string
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *       - in: query
 *         name: entityId
 *         schema:
 *           type: string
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
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *     responses:
 *       200:
 *         description: Audit logs retrieved
 */
const validateAuditLogQuery = [
  query('startDate').optional().isISO8601().withMessage('startDate must be a valid ISO 8601 date'),
  query('endDate').optional().isISO8601().withMessage('endDate must be a valid ISO 8601 date'),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100'),
];

router.get('/', authenticateToken, requireHR as any, validateAuditLogQuery, async (req: Request, res: Response): Promise<void> => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ success: false, message: 'Validation error', errors: errors.array() });
    return;
  }
  try {
    const db = getDb(req) as any;
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, parseInt(req.query.limit as string) || 50);
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};
    if (req.query.entity) where.entity = req.query.entity;
    if (req.query.action) where.action = req.query.action;
    if (req.query.userId) where.userId = req.query.userId;
    if (req.query.entityId) where.entityId = req.query.entityId;
    if (req.query.startDate || req.query.endDate) {
      where.createdAt = {
        ...(req.query.startDate ? { gte: new Date(req.query.startDate as string) } : {}),
        ...(req.query.endDate ? { lte: new Date(req.query.endDate as string) } : {}),
      };
    }

    const [logs, total] = await Promise.all([
      db.auditLog.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' } }),
      db.auditLog.count({ where }),
    ]);

    res.json({
      success: true,
      message: 'Audit logs retrieved',
      data: logs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Failed to fetch audit logs') });
  }
});

export default router;
