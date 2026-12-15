import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { hasPermission } from '../utils/hasPermission';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { NotificationService } from '../services/notificationService';
import { isDecidingOwnRequest } from '../utils/ownDecision';

const router = Router();
const notificationService = new NotificationService();

const employeeSelect = {
  id: true,
  firstName: true,
  lastName: true,
  avatarUrl: true,
  department: { select: { name: true } },
};

router.use(authenticateToken);

// ── Reward Items (catalog) ────────────────────────────────────────────────────

// GET /api/rewards/items
router.get(
  '/items',
  requirePermission('recognition:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const items = await (db as any).rewardItem.findMany({
        where: { workspaceId: req.user!.workspaceId, deletedAt: null, isActive: true },
        orderBy: { pointsCost: 'asc' },
      });
      res.json(successResponse(items, 'Reward items'));
    } catch (err) {
      logApiError(req, 'rewards.GET_items', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// POST /api/rewards/items
router.post(
  '/items',
  // `create` is what every employee holds to give kudos, so it can't also open the catalog.
  requirePermission('recognition:edit'),
  body('name').trim().notEmpty().withMessage('name is required'),
  body('description').optional().trim(),
  body('pointsCost').isInt({ min: 1 }).withMessage('pointsCost must be a positive integer'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, description, pointsCost } = req.body;
      const db = getDb(req);
      const item = await (db as any).rewardItem.create({
        data: {
          workspaceId: req.user!.workspaceId,
          name: String(name).trim(),
          description: description ? String(description).trim() : null,
          pointsCost: Number(pointsCost),
        },
      });
      res.status(201).json(successResponse(item, 'Reward item created'));
    } catch (err) {
      logApiError(req, 'rewards.POST_item_create', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// PUT /api/rewards/items/:id
router.put(
  '/items/:id',
  requirePermission('recognition:edit'),
  param('id').notEmpty(),
  body('name').optional().trim().notEmpty(),
  body('description').optional().trim(),
  body('pointsCost').optional().isInt({ min: 1 }),
  body('isActive').optional().isBoolean(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).rewardItem.findFirst({
        where: { id, workspaceId: req.user!.workspaceId, deletedAt: null },
      });
      if (!existing) {
        res.status(404).json(errorResponse('Reward item not found'));
        return;
      }
      const { name, description, pointsCost, isActive } = req.body;
      const item = await (db as any).rewardItem.update({
        where: { id: existing.id },
        data: {
          ...(name !== undefined && { name: String(name).trim() }),
          ...(description !== undefined && { description: description ? String(description).trim() : null }),
          ...(pointsCost !== undefined && { pointsCost: Number(pointsCost) }),
          ...(isActive !== undefined && { isActive }),
        },
      });
      res.json(successResponse(item, 'Reward item updated'));
    } catch (err) {
      logApiError(req, 'rewards.PUT_item_update', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// DELETE /api/rewards/items/:id
router.delete(
  '/items/:id',
  requirePermission('recognition:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).rewardItem.findFirst({
        where: { id, workspaceId: req.user!.workspaceId, deletedAt: null },
      });
      if (!existing) {
        res.status(404).json(errorResponse('Reward item not found'));
        return;
      }
      await (db as any).rewardItem.update({ where: { id: existing.id }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Reward item deleted'));
    } catch (err) {
      logApiError(req, 'rewards.DELETE_item', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// ── Reward Redemptions ────────────────────────────────────────────────────────

// GET /api/rewards/redemptions
router.get(
  '/redemptions',
  requirePermission('recognition:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId;
      const isHr = req.user!.isSuperAdmin || hasPermission(req.user!, 'recognition:edit');
      const employeeId = req.user!.employeeId;

      const redemptions = await (db as any).rewardRedemption.findMany({
        where: {
          workspaceId,
          // No employee profile means no redemptions of one's own, not everyone's.
          ...(isHr ? {} : { employeeId: employeeId ?? '' }),
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          employee: { select: employeeSelect },
          rewardItem: true,
          processedBy: { select: employeeSelect },
        },
      });

      const result = redemptions.map((r: any) => ({
        id: r.id,
        workspaceId: r.workspaceId,
        employeeId: r.employeeId,
        rewardItemId: r.rewardItemId,
        employee: r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : '—',
        employeeData: r.employee,
        department: r.employee?.department?.name ?? '—',
        reward: r.rewardItem?.name ?? '—',
        rewardItem: r.rewardItem,
        points: r.pointsSpent,
        pointsSpent: r.pointsSpent,
        date: r.createdAt?.toISOString(),
        createdAt: r.createdAt?.toISOString(),
        updatedAt: r.updatedAt?.toISOString(),
        status: r.status,
        note: r.note,
        processedAt: r.processedAt?.toISOString() ?? null,
        processedBy: r.processedBy ? `${r.processedBy.firstName} ${r.processedBy.lastName}` : null,
      }));

      res.json(successResponse(result, 'Reward redemptions'));
    } catch (err) {
      logApiError(req, 'rewards.GET_redemptions', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// POST /api/rewards/redemptions — request a reward redemption
router.post(
  '/redemptions',
  requirePermission('recognition:create'),
  body('rewardItemId').notEmpty().withMessage('rewardItemId is required'),
  body('note').optional().trim().isLength({ max: 500 }),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId;
      const employeeId = req.user!.employeeId;
      if (!employeeId) {
        res.status(400).json(errorResponse('You must have an employee profile to redeem rewards'));
        return;
      }

      const item = await (db as any).rewardItem.findFirst({
        where: { id: req.body.rewardItemId, workspaceId, deletedAt: null, isActive: true },
      });
      if (!item) {
        res.status(404).json(errorResponse('Reward item not found'));
        return;
      }

      const [earnedAgg, spentAgg] = await Promise.all([
        (db as any).recognition.aggregate({
          where: { recipientEmployeeId: employeeId, deletedAt: null },
          _sum: { points: true },
        }),
        (db as any).rewardRedemption.aggregate({
          where: { employeeId, status: { in: ['PENDING', 'APPROVED', 'REDEEMED'] } },
          _sum: { pointsSpent: true },
        }),
      ]);

      const available = (earnedAgg._sum.points ?? 0) - (spentAgg._sum.pointsSpent ?? 0);
      if (available < item.pointsCost) {
        res.status(400).json(errorResponse(`Insufficient points. You have ${available} pts, this reward costs ${item.pointsCost} pts.`));
        return;
      }

      const redemption = await (db as any).rewardRedemption.create({
        data: {
          workspaceId,
          employeeId,
          rewardItemId: item.id,
          pointsSpent: item.pointsCost,
          note: req.body.note ? String(req.body.note).trim() : null,
        },
        include: {
          employee: { select: employeeSelect },
          rewardItem: true,
        },
      });

      res.status(201).json(successResponse(redemption, 'Redemption requested'));
    } catch (err) {
      logApiError(req, 'rewards.POST_redemption', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// PATCH /api/rewards/redemptions/:id — approve, reject, or mark redeemed
router.patch(
  '/redemptions/:id',
  requirePermission('recognition:approve'),
  param('id').notEmpty(),
  body('status').isIn(['APPROVED', 'REDEEMED', 'REJECTED']).withMessage('status must be APPROVED, REDEEMED, or REJECTED'),
  body('note').optional().trim().isLength({ max: 500 }),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const processorEmployeeId = req.user!.employeeId;
      const existing = await (db as any).rewardRedemption.findFirst({
        where: { id, workspaceId: req.user!.workspaceId },
      });
      if (!existing) {
        res.status(404).json(errorResponse('Redemption not found'));
        return;
      }
      if (isDecidingOwnRequest(req.user!, existing.employeeId)) {
        res.status(403).json(errorResponse('You cannot decide your own reward request'));
        return;
      }
      // Rejecting gives the points back, so a rejected request can't be reopened:
      // the points may already be spent on something else.
      const next: Record<string, string[]> = { PENDING: ['APPROVED', 'REDEEMED', 'REJECTED'], APPROVED: ['REDEEMED', 'REJECTED'] };
      if (!next[existing.status]?.includes(req.body.status)) {
        res.status(400).json(errorResponse(`This request was already ${existing.status.toLowerCase()}`));
        return;
      }
      const updated = await (db as any).rewardRedemption.update({
        where: { id: existing.id },
        data: {
          status: req.body.status,
          ...(req.body.note !== undefined && { note: req.body.note ? String(req.body.note).trim() : null }),
          processedAt: new Date(),
          ...(processorEmployeeId && { processedById: processorEmployeeId }),
        },
        include: {
          employee: { select: employeeSelect },
          rewardItem: true,
        },
      });
      const outcome: Record<string, string> = {
        APPROVED: `Your request for ${updated.rewardItem.name} was approved.`,
        REDEEMED: `${updated.rewardItem.name} has been handed over to you.`,
        REJECTED: `Your request for ${updated.rewardItem.name} was rejected. Your ${updated.pointsSpent} points are back in your balance.`,
      };
      void notificationService.requestDecided({
        employeeId: existing.employeeId,
        title: `Reward request ${req.body.status.toLowerCase()}`,
        message: outcome[req.body.status]!,
        good: req.body.status !== 'REJECTED', category: 'recognition', actionUrl: '/recognition',
      }, db);
      res.json(successResponse(updated, 'Redemption updated'));
    } catch (err) {
      logApiError(req, 'rewards.PATCH_redemption', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// GET /api/rewards/balance — current user's point balance
router.get(
  '/balance',
  requirePermission('recognition:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const employeeId = req.user!.employeeId;
      if (!employeeId) {
        res.json(successResponse({ earned: 0, spent: 0, available: 0 }, 'Point balance'));
        return;
      }

      const [earnedAgg, spentAgg] = await Promise.all([
        (db as any).recognition.aggregate({
          where: { recipientEmployeeId: employeeId, deletedAt: null },
          _sum: { points: true },
        }),
        (db as any).rewardRedemption.aggregate({
          where: { employeeId, status: { in: ['PENDING', 'APPROVED', 'REDEEMED'] } },
          _sum: { pointsSpent: true },
        }),
      ]);

      const earned = earnedAgg._sum.points ?? 0;
      const spent = spentAgg._sum.pointsSpent ?? 0;
      res.json(successResponse({ earned, spent, available: earned - spent }, 'Point balance'));
    } catch (err) {
      logApiError(req, 'rewards.GET_balance', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

export default router;
