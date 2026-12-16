import { REAL_STAFF } from '../utils/placeholderOwner';
import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param, query } from 'express-validator';
import { authenticateToken, requireModuleInPlan, requirePermission, requireAnyPermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { hasPermission } from '../utils/hasPermission';
import { getDb } from '../utils/getDb';
import { logApiError, logWarn, serializeErrorForLog } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { NotificationService } from '../services/notificationService';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const router = Router();
const notificationService = new NotificationService();

/* Field-level read policy — maps the Role Builder's catalog field ids
   (rbac.ts, module "recognition") to the wire keys transformRow returns.
   `points` is the catalog's sensitive field. Applied to the row-returning
   feeds (GET / and GET /me); aggregate stats/leaderboard endpoints are
   left untouched. */
const RECOGNITION_READ_MAP: Record<string, readonly string[]> = {
  giver: ['giver', 'giverEmployee'],
  recipient: ['recipient', 'recipientEmployee'],
  badge: ['badge'],
  message: ['message'],
  points: ['points'],
  date: ['date'],
};
// Structural / relational keys the UI needs regardless of field restrictions.
const RECOGNITION_READ_ALWAYS_KEEP = [
  'id', 'fromUserId', 'toUserId', 'isPublic', 'createdAt', 'updatedAt',
] as const;

/** Same ceiling as the give-kudos form; points are spendable in the rewards store. */
const MAX_POINTS = 500;
const VALID_BADGES = ['ABOVE_AND_BEYOND', 'GREAT_IDEA', 'TEAM_PLAYER', 'GOAL_CRUSHER', 'HELPING_HAND'];

const BADGE_LABEL: Record<string, string> = {
  ABOVE_AND_BEYOND: 'Above & Beyond',
  GREAT_IDEA: 'Great Idea',
  TEAM_PLAYER: 'Team Player',
  GOAL_CRUSHER: 'Goal Crusher',
  HELPING_HAND: 'Helping Hand',
};

const employeeSelect = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  department: { select: { name: true } },
};

function transformRow(row: any) {
  return {
    id: row.id,
    fromUserId: row.giverEmployeeId,
    toUserId: row.recipientEmployeeId,
    badge: row.badge,
    message: row.message,
    isPublic: row.isPublic,
    points: row.points,
    date: row.createdAt?.toISOString?.() ?? row.createdAt,
    createdAt: row.createdAt?.toISOString?.() ?? row.createdAt,
    updatedAt: row.updatedAt?.toISOString?.() ?? row.updatedAt,
    giver: row.giver ? `${row.giver.firstName} ${row.giver.lastName}` : null,
    recipient: row.recipient ? `${row.recipient.firstName} ${row.recipient.lastName}` : null,
    giverEmployee: row.giver ?? null,
    recipientEmployee: row.recipient ?? null,
  };
}

router.use(authenticateToken, requireModuleInPlan('recognition'));

// GET /api/recognition — the workspace feed: public kudos, plus the caller's own private ones
router.get(
  '/',
  requirePermission('recognition:view'),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('cursor').optional().isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const limit = Math.min(parseInt(String(req.query['limit'] ?? '50'), 10) || 50, 100);
      const cursor = req.query['cursor'] ? String(req.query['cursor']) : undefined;
      const showPrivate = req.user!.isSuperAdmin || hasPermission(req.user!, 'recognition:edit');
      const me = req.user!.employeeId ?? '__none__';

      const rows = await (db as any).recognition.findMany({
        where: {
          workspaceId: req.user!.workspaceId!,
          deletedAt: null,
          // A private kudos is between its two people (and whoever manages recognition).
          ...(showPrivate ? {} : { OR: [{ isPublic: true }, { giverEmployeeId: me }, { recipientEmployeeId: me }] }),
        },
        orderBy: { createdAt: 'desc' },
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        include: {
          giver: { select: employeeSelect },
          recipient: { select: employeeSelect },
        },
      });

      const hasMore = rows.length > limit;
      const data = hasMore ? rows.slice(0, limit) : rows;

      const rule = expandFieldRule(getFieldRule(req, 'recognition', 'view'), RECOGNITION_READ_MAP);
      res.json(successResponse(filterFields(data.map(transformRow), rule, RECOGNITION_READ_ALWAYS_KEEP), 'Recognition feed'));
    } catch (err) {
      logApiError(req, 'recognition.GET_feed', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// GET /api/recognition/stats — aggregate stats
router.get(
  '/stats',
  requirePermission('recognition:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

      const [thisMonth, lastMonth, totalPointsAgg, givers, allEmployees] = await Promise.all([
        (db as any).recognition.count({ where: { workspaceId: req.user!.workspaceId!, deletedAt: null, createdAt: { gte: startOfMonth } } }),
        (db as any).recognition.count({ where: { workspaceId: req.user!.workspaceId!, deletedAt: null, createdAt: { gte: startOfLastMonth, lte: endOfLastMonth } } }),
        (db as any).recognition.aggregate({ where: { workspaceId: req.user!.workspaceId!, deletedAt: null, createdAt: { gte: startOfMonth } }, _sum: { points: true } }),
        (db as any).recognition.groupBy({
          by: ['giverEmployeeId'],
          where: { workspaceId: req.user!.workspaceId!, deletedAt: null, createdAt: { gte: startOfMonth } },
        }),
        (db as any).employee.count({ where: { workspaceId: req.user!.workspaceId!, status: 'ACTIVE', deletedAt: null, ...REAL_STAFF } }),
      ]);

      const participation = allEmployees > 0 ? Math.round((givers.length / allEmployees) * 100) : 0;
      const monthChange = lastMonth > 0 ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100) : 0;

      res.json(successResponse({
        kudosThisMonth: thisMonth,
        kudosLastMonth: lastMonth,
        monthChange,
        pointsThisMonth: totalPointsAgg._sum.points ?? 0,
        participationPct: participation,
        allEmployeesCount: allEmployees,
        activeGiversCount: givers.length,
      }, 'Recognition stats'));
    } catch (err) {
      logApiError(req, 'recognition.GET_stats', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// GET /api/recognition/leaderboard — top employees by kudos received (last N days)
router.get(
  '/leaderboard',
  requirePermission('recognition:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const days = parseInt(String(req.query['days'] ?? '90'), 10) || 90;
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const grouped = await (db as any).recognition.groupBy({
        by: ['recipientEmployeeId'],
        where: { workspaceId: req.user!.workspaceId!, deletedAt: null, createdAt: { gte: since } },
        _count: { id: true },
        _sum: { points: true },
        orderBy: { _count: { id: 'desc' } },
        take: 20,
      });

      const employeeIds = grouped.map((g: any) => g.recipientEmployeeId);
      const [employees, badgeCounts] = await Promise.all([
        (db as any).employee.findMany({
          where: { id: { in: employeeIds } },
          select: employeeSelect,
        }),
        (db as any).recognition.groupBy({
          by: ['recipientEmployeeId', 'badge'],
          where: { workspaceId: req.user!.workspaceId!, deletedAt: null, createdAt: { gte: since }, recipientEmployeeId: { in: employeeIds } },
          _count: { id: true },
        }),
      ]);

      const empMap = Object.fromEntries(employees.map((e: any) => [e.id, e])) as Record<string, any>;
      const badgeMap: Record<string, Set<string>> = {};
      for (const b of badgeCounts as any[]) {
        if (!badgeMap[b.recipientEmployeeId]) badgeMap[b.recipientEmployeeId] = new Set();
        badgeMap[b.recipientEmployeeId]!.add(b.badge);
      }

      const leaderboard = (grouped as any[]).map((g: any, idx: number) => ({
        rank: idx + 1,
        employee: empMap[g.recipientEmployeeId] ?? null,
        name: empMap[g.recipientEmployeeId]
          ? `${empMap[g.recipientEmployeeId].firstName} ${empMap[g.recipientEmployeeId].lastName}`
          : '—',
        dept: empMap[g.recipientEmployeeId]?.department?.name ?? '—',
        kudos: g._count.id,
        badges: badgeMap[g.recipientEmployeeId]?.size ?? 0,
        points: g._sum.points ?? 0,
      }));

      res.json(successResponse(leaderboard, 'Recognition leaderboard'));
    } catch (err) {
      logApiError(req, 'recognition.GET_leaderboard', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// GET /api/recognition/leaderboard/departments — kudos by department (last 30 days)
router.get(
  '/leaderboard/departments',
  requirePermission('recognition:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      const recipients = await (db as any).recognition.findMany({
        where: { workspaceId: req.user!.workspaceId!, deletedAt: null, createdAt: { gte: since } },
        select: { recipient: { select: { department: { select: { id: true, name: true } } } } },
      });

      const deptCount: Record<string, { name: string; count: number }> = {};
      for (const r of recipients as any[]) {
        const dept = r.recipient?.department;
        if (!dept) continue;
        if (!deptCount[dept.id]) deptCount[dept.id] = { name: dept.name, count: 0 };
        deptCount[dept.id]!.count++;
      }

      const sorted = Object.values(deptCount).sort((a, b) => b.count - a.count);
      res.json(successResponse(sorted, 'Department leaderboard'));
    } catch (err) {
      logApiError(req, 'recognition.GET_dept_leaderboard', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// GET /api/recognition/me — recognitions the caller received
router.get(
  '/me',
  requirePermission('recognition:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const employeeId = req.user!.employeeId;
      if (!employeeId) {
        res.json(successResponse([], 'My recognitions'));
        return;
      }
      const rows = await (db as any).recognition.findMany({
        where: { recipientEmployeeId: employeeId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { giver: { select: employeeSelect } },
      });
      const rule = expandFieldRule(getFieldRule(req, 'recognition', 'view'), RECOGNITION_READ_MAP);
      res.json(successResponse(filterFields(rows.map(transformRow), rule, RECOGNITION_READ_ALWAYS_KEEP), 'My recognitions'));
    } catch (err) {
      logApiError(req, 'recognition.GET_me', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// POST /api/recognition — give kudos
router.post(
  '/',
  requirePermission('recognition:create'),
  body('toUserId').notEmpty().withMessage('Choose who the kudos is for'),
  body('badge').isIn(VALID_BADGES).withMessage(`badge must be one of: ${VALID_BADGES.join(', ')}`),
  body('message').trim().isLength({ min: 5, max: 500 }).withMessage('message must be 5–500 characters'),
  body('isPublic').optional().isBoolean(),
  body('points').optional().isInt({ min: 0, max: MAX_POINTS }).withMessage(`points must be 0–${MAX_POINTS}`),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { toUserId, badge, message, isPublic = true, points = 50 } = req.body;
      const giverEmployeeId = req.user!.employeeId;
      if (!giverEmployeeId) {
        res.status(400).json(errorResponse('You must have an employee profile to give kudos'));
        return;
      }
      if (toUserId === giverEmployeeId) {
        res.status(400).json(errorResponse('You cannot give kudos to yourself'));
        return;
      }

      const db = getDb(req);
      const workspaceId = req.user!.workspaceId;
      const recipient = await (db as any).employee.findFirst({
        where: { id: toUserId, workspaceId, deletedAt: null, status: { not: 'TERMINATED' } },
        select: { id: true, firstName: true, userId: true },
      });
      if (!recipient) {
        res.status(404).json(errorResponse('Recipient not found'));
        return;
      }

      const row = await (db as any).recognition.create({
        data: {
          workspaceId,
          giverEmployeeId,
          recipientEmployeeId: toUserId,
          badge,
          message: message.trim(),
          isPublic,
          points: Number(points),
        },
        include: {
          giver: { select: employeeSelect },
          recipient: { select: employeeSelect },
        },
      });

      const giverName = `${row.giver.firstName} ${row.giver.lastName}`;
      const badgeLabel = BADGE_LABEL[badge] ?? badge;
      if (recipient.userId) {
        notificationService.create(
          recipient.userId,
          `You earned the ${badgeLabel} badge!`,
          `${giverName} recognised you: "${message.trim().slice(0, 80)}${message.length > 80 ? '…' : ''}"`,
          db,
          { type: 'info', category: 'recognition', actionUrl: '/recognition' },
        ).catch((err) => logWarn(req, 'notification.dispatch.failed', serializeErrorForLog(err)));
      }

      res.status(201).json(successResponse(transformRow(row), 'Kudos sent'));
    } catch (err) {
      logApiError(req, 'recognition.POST_create', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// GET /api/recognition/:id — one kudos, under the feed's visibility rule
router.get('/:id', requirePermission('recognition:view'), param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const showPrivate = req.user!.isSuperAdmin || hasPermission(req.user!, 'recognition:edit');
    const me = req.user!.employeeId ?? '__none__';
    const row = await (db as any).recognition.findFirst({
      where: {
        id: String(req.params['id']),
        workspaceId: req.user!.workspaceId!,
        deletedAt: null,
        ...(showPrivate ? {} : { OR: [{ isPublic: true }, { giverEmployeeId: me }, { recipientEmployeeId: me }] }),
      },
      include: { giver: { select: employeeSelect }, recipient: { select: employeeSelect } },
    });
    if (!row) {
      res.status(404).json(errorResponse('Recognition not found'));
      return;
    }
    const rule = expandFieldRule(getFieldRule(req, 'recognition', 'view'), RECOGNITION_READ_MAP);
    res.json(successResponse(filterFields(transformRow(row), rule, RECOGNITION_READ_ALWAYS_KEEP), 'Recognition'));
  } catch (err) {
    logApiError(req, 'recognition.GET_one', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
});

// PATCH|PUT /api/recognition/:id — edit a kudos (sender or recognition:edit holder)
const updateRecognition = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const id = String(req.params['id']);
    const existing = await (db as any).recognition.findFirst({
      where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null },
      select: { id: true, giverEmployeeId: true },
    });
    if (!existing) {
      res.status(404).json(errorResponse('Recognition not found'));
      return;
    }
    const canManage = req.user!.isSuperAdmin || hasPermission(req.user!, 'recognition:edit');
    const isSender = existing.giverEmployeeId === req.user!.employeeId;
    if (!canManage && !isSender) {
      res.status(403).json(errorResponse('Access denied'));
      return;
    }

    const { badge, message, isPublic, points, archivedAt } = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (badge !== undefined) data.badge = badge;
    if (typeof message === 'string') data.message = message.trim();
    if (isPublic !== undefined) data.isPublic = Boolean(isPublic);
    if (points !== undefined) data.points = Number(points) || 0;
    if (typeof archivedAt === 'string') data.deletedAt = new Date(); // row menu "Archive"
    if (Object.keys(data).length === 0) {
      res.status(400).json(errorResponse('No editable fields provided'));
      return;
    }

    const row = await (db as any).recognition.update({
      where: { id: existing.id },
      data,
      include: {
        giver: { select: employeeSelect },
        recipient: { select: employeeSelect },
      },
    });
    res.json(successResponse(transformRow(row), 'Recognition updated'));
  } catch (err) {
    logApiError(req, 'recognition.UPDATE', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
};

const recognitionUpdateValidators = [
  // Senders edit their own kudos with the `create` grant they sent it with; the
  // handler then enforces sender-or-`recognition:edit`. Gating on edit alone
  // (as before) locked every sender out of their own kudos.
  requireAnyPermission(['recognition:edit', 'recognition:create']),
  param('id').notEmpty(),
  body('badge').optional().isIn(VALID_BADGES).withMessage(`badge must be one of: ${VALID_BADGES.join(', ')}`),
  body('message').optional().trim().isLength({ min: 5, max: 500 }).withMessage('message must be 5–500 characters'),
  body('isPublic').optional().isBoolean(),
  body('points').optional().isInt({ min: 0, max: MAX_POINTS }).withMessage(`points must be 0–${MAX_POINTS}`),
  validateRequest,
];
router.patch('/:id', ...recognitionUpdateValidators, updateRecognition);
router.put('/:id', ...recognitionUpdateValidators, updateRecognition);

// DELETE /api/recognition/:id — sender or HR/Admin
router.delete(
  '/:id',
  requirePermission('recognition:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const row = await (db as any).recognition.findFirst({
        where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null },
        select: { id: true, giverEmployeeId: true },
      });
      if (!row) {
        res.status(404).json(errorResponse('Recognition not found'));
        return;
      }
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'recognition:delete');
      const isSender = row.giverEmployeeId === req.user!.employeeId;
      if (!isHr && !isSender) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }
      await (db as any).recognition.update({ where: { id: row.id }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Recognition removed'));
    } catch (err) {
      logApiError(req, 'recognition.DELETE', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

export default router;
