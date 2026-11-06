import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { query, validationResult } from 'express-validator';
import { publicServerErrorMessage } from '../utils/publicError';
import { getDb } from '../utils/getDb';

const router = Router();


const validateAuditLogQuery = [
  query('startDate').optional().isISO8601().withMessage('startDate must be a valid ISO 8601 date'),
  query('endDate').optional().isISO8601().withMessage('endDate must be a valid ISO 8601 date'),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100'),
];

/** Map a DB AuditLog row to the wire shape the audit-logs UI consumes.
 *  Workspaces share one tenant DB, so every query is filtered to the caller's
 *  workspace — the previous comment assumed otherwise and leaked every
 *  workspace's audit trail (IPs included) to any audit-logs viewer. */
function transformAuditLog(row: any) {
  return {
    id: row.id,
    timestamp: row.timestamp?.toISOString?.() ?? row.timestamp,
    actor: row.actorName,
    actorId: row.actorId ?? null,
    action: row.action,
    resource: row.resource,
    resourceId: row.resourceId ?? null,
    ip: row.ipAddress ?? null,
    ipAddress: row.ipAddress ?? null,
    userAgent: row.userAgent ?? null,
    severity: row.severity,
    summary: row.summary,
    metadata: row.metadata ?? {},
  };
}

router.get('/', authenticateToken, requirePermission('audit-logs:view') as any, validateAuditLogQuery, async (req: Request, res: Response): Promise<void> => {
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

    const where: Record<string, unknown> = { workspaceId: req.user!.workspaceId! };
    // Accept both the schema field names and the legacy UI aliases.
    const resource = req.query.resource ?? req.query.entity;
    const resourceId = req.query.resourceId ?? req.query.entityId;
    const actorId = req.query.actorId ?? req.query.userId;
    if (resource) where.resource = resource;
    if (req.query.action) where.action = req.query.action;
    if (req.query.severity) where.severity = req.query.severity;
    if (actorId) where.actorId = actorId;
    if (resourceId) where.resourceId = resourceId;
    if (req.query.search) {
      const q = String(req.query.search);
      where.OR = [
        { summary: { contains: q, mode: 'insensitive' } },
        { actorName: { contains: q, mode: 'insensitive' } },
        { resource: { contains: q, mode: 'insensitive' } },
      ];
    }
    if (req.query.startDate || req.query.endDate) {
      where.timestamp = {
        ...(req.query.startDate ? { gte: new Date(req.query.startDate as string) } : {}),
        ...(req.query.endDate ? { lte: new Date(req.query.endDate as string) } : {}),
      };
    }

    const [logs, total] = await Promise.all([
      db.auditLog.findMany({ where, skip, take: limit, orderBy: { timestamp: 'desc' } }),
      db.auditLog.count({ where }),
    ]);

    res.json({
      success: true,
      message: 'Audit logs retrieved',
      data: logs.map(transformAuditLog),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Failed to fetch audit logs') });
  }
});

export default router;
