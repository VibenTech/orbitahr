import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param, query } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { hasPermission } from '../utils/hasPermission';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { NotificationService } from '../services/notificationService';

const router = Router();
const notificationService = new NotificationService();

const VALID_BADGES = [
  'INNOVATION', 'TEAMWORK', 'LEADERSHIP', 'EXCELLENCE', 'MENTORSHIP',
  'CUSTOMER_FOCUS', 'PROBLEM_SOLVER', 'RISING_STAR', 'ABOVE_AND_BEYOND', 'CULTURE_CHAMPION',
];

const userSelect = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  department: { select: { name: true } },
  position: { select: { title: true } },
};

router.use(authenticateToken);

// GET /api/recognition?limit=&cursor= — public feed, all authenticated users
router.get(
  '/',
  requirePermission('workspace:member'),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const limit = Math.min(parseInt(String(req.query['limit'] ?? '30'), 10) || 30, 100);
      const cursor = req.query['cursor'] ? String(req.query['cursor']) : undefined;

      const rows = await (db as any).recognition.findMany({
        where: { isPublic: true },
        orderBy: { createdAt: 'desc' },
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        include: {
          fromUser: { select: userSelect },
          toUser: { select: userSelect },
        },
      });

      const hasMore = rows.length > limit;
      const data = hasMore ? rows.slice(0, limit) : rows;
      const nextCursor = hasMore ? data[data.length - 1].id : null;

      res.json(successResponse({ items: data, nextCursor }, 'Recognition feed'));
    } catch (err) {
      logApiError(req, 'recognition.GET_feed', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// GET /api/recognition/me — recognitions the caller received
router.get(
  '/me',
  requirePermission('workspace:member'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const rows = await (db as any).recognition.findMany({
        where: { toUserId: req.user!.userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { fromUser: { select: userSelect } },
      });
      res.json(successResponse(rows, 'My recognitions'));
    } catch (err) {
      logApiError(req, 'recognition.GET_me', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// GET /api/recognition/user/:userId — recognitions a specific user received (HR/Admin or self)
router.get(
  '/user/:userId',
  requirePermission('workspace:member'),
  param('userId').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId } = req.params as { userId: string };
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'employees:view');
      const isSelf = req.user!.userId === userId;
      if (!isHr && !isSelf) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }
      const db = getDb(req);
      const rows = await (db as any).recognition.findMany({
        where: { toUserId: userId },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: { fromUser: { select: userSelect }, toUser: { select: userSelect } },
      });
      res.json(successResponse(rows, 'User recognitions'));
    } catch (err) {
      logApiError(req, 'recognition.GET_user', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// GET /api/recognition/leaderboard — top 10 most-recognised employees (last 30 days)
router.get(
  '/leaderboard',
  requirePermission('workspace:member'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const grouped = await (db as any).recognition.groupBy({
        by: ['toUserId'],
        where: { createdAt: { gte: since } },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      });

      const userIds = grouped.map((g: any) => g.toUserId);
      const users = await (db as any).user.findMany({
        where: { id: { in: userIds } },
        select: userSelect,
      });
      const userMap = Object.fromEntries(users.map((u: any) => [u.id, u]));

      const leaderboard = grouped.map((g: any) => ({
        user: userMap[g.toUserId],
        count: g._count.id,
      }));

      res.json(successResponse(leaderboard, 'Recognition leaderboard'));
    } catch (err) {
      logApiError(req, 'recognition.GET_leaderboard', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// POST /api/recognition — any employee can give recognition
router.post(
  '/',
  requirePermission('workspace:member'),
  body('toUserId').notEmpty().withMessage('toUserId is required'),
  body('badge').isIn(VALID_BADGES).withMessage('Invalid badge type'),
  body('message').trim().isLength({ min: 5, max: 500 }).withMessage('Message must be 5–500 characters'),
  body('isPublic').optional().isBoolean(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { toUserId, badge, message, isPublic = true } = req.body;
      if (toUserId === req.user!.userId) {
        res.status(400).json(errorResponse('You cannot recognise yourself'));
        return;
      }

      const db = getDb(req);
      const recipient = await (db as any).user.findUnique({
        where: { id: toUserId },
        select: { id: true, firstName: true },
      });
      if (!recipient) {
        res.status(404).json(errorResponse('Recipient not found'));
        return;
      }

      const row = await (db as any).recognition.create({
        data: {
          fromUserId: req.user!.userId,
          toUserId,
          badge,
          message: message.trim(),
          isPublic,
        },
        include: {
          fromUser: { select: userSelect },
          toUser: { select: userSelect },
        },
      });

      const badgeLabel = badge.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
      notificationService.create(
        toUserId,
        `You earned a ${badgeLabel} badge!`,
        `${row.fromUser.firstName} ${row.fromUser.lastName} recognised you: "${message.trim().slice(0, 80)}${message.length > 80 ? '…' : ''}"`,
        db,
        { type: 'info', category: 'recognition', actionUrl: '/recognition' },
      ).catch(() => {});

      res.status(201).json(successResponse(row, 'Recognition sent'));
    } catch (err) {
      logApiError(req, 'recognition.POST_create', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// DELETE /api/recognition/:id — sender or HR/Admin
router.delete(
  '/:id',
  requirePermission('workspace:member'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const row = await (db as any).recognition.findUnique({
        where: { id: req.params['id'] },
        select: { id: true, fromUserId: true },
      });
      if (!row) {
        res.status(404).json(errorResponse('Recognition not found'));
        return;
      }
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'employees:edit');
      const isSender = row.fromUserId === req.user!.userId;
      if (!isHr && !isSender) {
        res.status(403).json(errorResponse('Access denied'));
        return;
      }
      await (db as any).recognition.delete({ where: { id: row.id } });
      res.json(successResponse(null, 'Recognition removed'));
    } catch (err) {
      logApiError(req, 'recognition.DELETE', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

export default router;
