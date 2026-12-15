import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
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

// GET /api/awards — list all active awards for this workspace
router.get(
  '/',
  requirePermission('recognition:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId;
      const awards = await (db as any).award.findMany({
        where: { workspaceId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        include: {
          nominations: {
            where: { status: 'APPROVED' },
            include: { nominee: { select: employeeSelect } },
            orderBy: { createdAt: 'desc' },
            take: 5,
          },
          _count: { select: { nominations: { where: { status: 'APPROVED' } } } },
        },
      });

      const result = awards.map((a: any) => ({
        ...a,
        recipients: a._count?.nominations ?? 0,
      }));

      res.json(successResponse(result, 'Awards'));
    } catch (err) {
      logApiError(req, 'awards.GET_list', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// GET /api/awards/nominations — nominations waiting for a decision
router.get('/nominations', requirePermission('recognition:approve'), async (req: Request, res: Response): Promise<void> => {
  try {
    const rows = await getDb(req).awardNomination.findMany({
      where: { status: 'PENDING', award: { workspaceId: req.user!.workspaceId!, deletedAt: null } },
      orderBy: { createdAt: 'asc' },
      include: {
        award: { select: { id: true, name: true } },
        nominee: { select: employeeSelect },
        nominatedBy: { select: employeeSelect },
      },
    });
    res.json(successResponse(rows, 'Nominations waiting'));
  } catch (err) {
    logApiError(req, 'awards.GET_pending_nominations', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
});

// GET /api/awards/:id/nominations — every nomination for an award, notes
// included, so only for people who decide them.
router.get(
  '/:id/nominations',
  requirePermission('recognition:approve'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const awardId = String(req.params['id']);
      const nominations = await (db as any).awardNomination.findMany({
        // Only nominations for an award in the caller's workspace.
        where: { awardId, award: { workspaceId: req.user!.workspaceId! } },
        orderBy: { createdAt: 'desc' },
        include: {
          nominee: { select: employeeSelect },
          nominatedBy: { select: employeeSelect },
        },
      });
      res.json(successResponse(nominations, 'Award nominations'));
    } catch (err) {
      logApiError(req, 'awards.GET_nominations', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// POST /api/awards — create an award (HR/Admin)
router.post(
  '/',
  // `create` is what every employee holds to give kudos, so it can't also open the award list.
  requirePermission('recognition:edit'),
  body('name').trim().notEmpty().withMessage('name is required'),
  body('description').trim().notEmpty().withMessage('description is required'),
  body('criteria').optional().trim(),
  body('iconName').optional().trim(),
  body('tone').optional().isIn(['primary', 'success', 'warning', 'info', 'destructive']),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { name, description, criteria, iconName, tone = 'primary' } = req.body;
      const db = getDb(req);
      const award = await (db as any).award.create({
        data: {
          workspaceId: req.user!.workspaceId,
          name: String(name).trim(),
          description: String(description).trim(),
          criteria: criteria ? String(criteria).trim() : null,
          iconName: iconName ? String(iconName).trim() : null,
          tone,
        },
      });
      res.status(201).json(successResponse(award, 'Award created'));
    } catch (err) {
      logApiError(req, 'awards.POST_create', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// PUT /api/awards/:id — update an award
router.put(
  '/:id',
  requirePermission('recognition:edit'),
  param('id').notEmpty(),
  body('name').optional().trim().notEmpty(),
  body('description').optional().trim().notEmpty(),
  body('criteria').optional().trim(),
  body('iconName').optional().trim(),
  body('tone').optional().isIn(['primary', 'success', 'warning', 'info', 'destructive']),
  body('isActive').optional().isBoolean(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const workspaceId = req.user!.workspaceId;
      const existing = await (db as any).award.findFirst({
        where: { id, workspaceId, deletedAt: null },
      });
      if (!existing) {
        res.status(404).json(errorResponse('Award not found'));
        return;
      }
      const { name, description, criteria, iconName, tone, isActive } = req.body;
      const award = await (db as any).award.update({
        where: { id: existing.id },
        data: {
          ...(name !== undefined && { name: String(name).trim() }),
          ...(description !== undefined && { description: String(description).trim() }),
          ...(criteria !== undefined && { criteria: criteria ? String(criteria).trim() : null }),
          ...(iconName !== undefined && { iconName: iconName ? String(iconName).trim() : null }),
          ...(tone !== undefined && { tone }),
          ...(isActive !== undefined && { isActive }),
        },
      });
      res.json(successResponse(award, 'Award updated'));
    } catch (err) {
      logApiError(req, 'awards.PUT_update', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// DELETE /api/awards/:id — soft delete
router.delete(
  '/:id',
  requirePermission('recognition:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const workspaceId = req.user!.workspaceId;
      const existing = await (db as any).award.findFirst({
        where: { id, workspaceId, deletedAt: null },
      });
      if (!existing) {
        res.status(404).json(errorResponse('Award not found'));
        return;
      }
      await (db as any).award.update({ where: { id: existing.id }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Award deleted'));
    } catch (err) {
      logApiError(req, 'awards.DELETE', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// POST /api/awards/:id/nominate — nominate an employee for an award
router.post(
  '/:id/nominate',
  requirePermission('recognition:create'),
  param('id').notEmpty(),
  body('nomineeId').notEmpty().withMessage('Choose who to nominate'),
  body('note').optional().trim().isLength({ max: 500 }),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const awardId = String(req.params['id']);
      const workspaceId = req.user!.workspaceId;
      const giverEmployeeId = req.user!.employeeId;
      if (!giverEmployeeId) {
        res.status(400).json(errorResponse('You must have an employee profile to nominate'));
        return;
      }
      const award = await (db as any).award.findFirst({
        where: { id: awardId, workspaceId, deletedAt: null, isActive: true },
      });
      if (!award) {
        res.status(404).json(errorResponse('Award not found'));
        return;
      }
      const nominee = await (db as any).employee.findFirst({
        where: { id: req.body.nomineeId, workspaceId, deletedAt: null },
      });
      if (!nominee || nominee.status === 'TERMINATED') {
        res.status(404).json(errorResponse('Nominee not found'));
        return;
      }
      if (nominee.id === giverEmployeeId) {
        res.status(400).json(errorResponse('You cannot nominate yourself'));
        return;
      }
      const pending = await (db as any).awardNomination.findFirst({
        where: { awardId: award.id, nomineeId: nominee.id, nominatedById: giverEmployeeId, status: 'PENDING' },
        select: { id: true },
      });
      if (pending) {
        res.status(409).json(errorResponse('You have already nominated this person for this award'));
        return;
      }
      const nomination = await (db as any).awardNomination.create({
        data: {
          awardId: award.id,
          nomineeId: nominee.id,
          nominatedById: giverEmployeeId,
          note: req.body.note ? String(req.body.note).trim() : null,
        },
        include: {
          nominee: { select: employeeSelect },
          nominatedBy: { select: employeeSelect },
        },
      });
      res.status(201).json(successResponse(nomination, 'Nomination submitted'));
    } catch (err) {
      logApiError(req, 'awards.POST_nominate', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

// PATCH /api/awards/nominations/:nominationId — approve/reject (HR/Admin)
router.patch(
  '/nominations/:nominationId',
  requirePermission('recognition:approve'),
  param('nominationId').notEmpty(),
  body('status').isIn(['APPROVED', 'REJECTED']).withMessage('status must be APPROVED or REJECTED'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const nominationId = String(req.params['nominationId']);
      const workspaceId = req.user!.workspaceId;

      const nomination = await (db as any).awardNomination.findFirst({
        where: { id: nominationId, award: { workspaceId: req.user!.workspaceId! } },
        include: { award: { select: { workspaceId: true, name: true } } },
      });
      if (!nomination || nomination.award.workspaceId !== workspaceId) {
        res.status(404).json(errorResponse('Nomination not found'));
        return;
      }
      if (nomination.status !== 'PENDING') {
        res.status(400).json(errorResponse(`This nomination was already ${nomination.status.toLowerCase()}`));
        return;
      }
      if (isDecidingOwnRequest(req.user!, nomination.nomineeId)) {
        res.status(403).json(errorResponse('You cannot decide a nomination for yourself'));
        return;
      }
      const updated = await (db as any).awardNomination.update({
        where: { id: nomination.id },
        data: { status: req.body.status },
      });
      // Only a win is announced: nobody needs to hear they were turned down for
      // an award they did not know about.
      if (req.body.status === 'APPROVED') {
        void notificationService.requestDecided({
          employeeId: nomination.nomineeId,
          title: 'You won an award',
          message: `You received the ${nomination.award.name} award.`,
          good: true, category: 'recognition', actionUrl: '/recognition',
        }, db);
      }
      res.json(successResponse(updated, 'Nomination updated'));
    } catch (err) {
      logApiError(req, 'awards.PATCH_nomination', err);
      res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  },
);

export default router;
