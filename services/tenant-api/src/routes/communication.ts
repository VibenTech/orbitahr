import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param, query } from 'express-validator';
import { CommunicationController } from '../controllers/communicationController';
import { authenticateToken, requireAnyPermission, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { visibleAnnouncements } from '../services/announcementService';
import { notifyAudience } from '../services/announcementNotifier';
import { announcementReader } from '../utils/announcementReader';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';

const router = Router();
const communicationController = new CommunicationController();

router.use(authenticateToken);

router.get('/teammates', requirePermission('communication:view'), communicationController.getTeammates.bind(communicationController));

// Direct messages (static paths before :peerId)
router.get('/messages/direct/threads', requirePermission('communication:view'), communicationController.listDirectThreads.bind(communicationController));

// Marking as read is part of reading, so it needs no more than `view`.
router.patch(
  '/messages/direct/read',
  requirePermission('communication:view'),
  body('peerId').notEmpty().withMessage('Choose who to message'),
  validateRequest,
  communicationController.markDirectThreadRead.bind(communicationController),
);

router.get(
  '/messages/direct/:peerId',
  requirePermission('communication:view'),
  param('peerId').notEmpty().withMessage('Peer user ID is required'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 200 }).withMessage('Limit must be between 1 and 200'),
  validateRequest,
  communicationController.getDirectMessages.bind(communicationController),
);

router.post(
  '/messages',
  requirePermission('communication:create'),
  body('content').notEmpty().trim().isLength({ min: 1, max: 4000 }).withMessage('Message content is required (max 4000 chars)'),
  body('receiverId').optional().isString(),
  body('groupId').optional().isString(),
  validateRequest,
  communicationController.sendMessage.bind(communicationController),
);

router.patch(
  '/messages/:messageId/read',
  requirePermission('communication:view'),
  param('messageId').notEmpty().withMessage('Message ID is required'),
  validateRequest,
  communicationController.markAsRead.bind(communicationController),
);

// Groups
router.get('/groups', requirePermission('communication:view'), communicationController.getGroups.bind(communicationController));

router.get(
  '/groups/:groupId',
  requirePermission('communication:view'),
  param('groupId').notEmpty().withMessage('Group ID is required'),
  validateRequest,
  communicationController.getGroup.bind(communicationController),
);

router.post(
  '/groups',
  requirePermission('communication:create'),
  body('name').notEmpty().trim().isLength({ min: 1, max: 100 }).withMessage('Group name is required'),
  body('description').optional().trim().isLength({ max: 500 }),
  body('memberIds').optional().isArray().withMessage('Choose the members again'),
  validateRequest,
  communicationController.createGroup.bind(communicationController),
);

router.post(
  '/groups/channel/department/:departmentId',
  requirePermission('communication:create'),
  param('departmentId').notEmpty(),
  validateRequest,
  communicationController.ensureDepartmentChannel.bind(communicationController),
);

router.post(
  '/groups/channel/project/:projectId',
  requirePermission('communication:create'),
  param('projectId').notEmpty(),
  validateRequest,
  communicationController.ensureProjectChannel.bind(communicationController),
);

router.get(
  '/groups/:groupId/messages',
  requirePermission('communication:view'),
  param('groupId').notEmpty().withMessage('Group ID is required'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 200 }).withMessage('Limit must be between 1 and 200'),
  validateRequest,
  communicationController.getGroupMessages.bind(communicationController),
);

router.patch(
  '/groups/:groupId/read',
  requirePermission('communication:view'),
  param('groupId').notEmpty().withMessage('Group ID is required'),
  validateRequest,
  communicationController.markGroupChannelRead.bind(communicationController),
);

// People run the channels they are admin of; the service checks that. `edit` and
// `delete` are for managing channels that belong to others.
router.post(
  '/groups/:groupId/members',
  requirePermission('communication:create'),
  param('groupId').notEmpty().withMessage('Group ID is required'),
  body('userId').notEmpty().withMessage('User ID is required'),
  validateRequest,
  communicationController.addGroupMember.bind(communicationController),
);

router.delete(
  '/groups/:groupId/members/:userId',
  requirePermission('communication:create'),
  param('groupId').notEmpty().withMessage('Group ID is required'),
  param('userId').notEmpty().withMessage('User ID is required'),
  validateRequest,
  communicationController.removeGroupMember.bind(communicationController),
);

// Removes the conversation for both people, so it isn't part of ordinary chatting.
router.delete(
  '/messages/direct/:peerId',
  requirePermission('communication:delete'),
  param('peerId').notEmpty().withMessage('Peer user ID is required'),
  validateRequest,
  communicationController.deleteDirectChat.bind(communicationController),
);

router.put(
  '/groups/:groupId',
  requireAnyPermission(['communication:create', 'communication:edit']),
  param('groupId').notEmpty().withMessage('Group ID is required'),
  body('name').optional().trim().isLength({ min: 1, max: 100 }),
  body('description').optional().trim().isLength({ max: 500 }),
  body('onlyAdminsCanPost').optional().isBoolean(),
  validateRequest,
  communicationController.updateGroup.bind(communicationController),
);

router.delete(
  '/groups/:groupId',
  requireAnyPermission(['communication:create', 'communication:delete']),
  param('groupId').notEmpty().withMessage('Group ID is required'),
  validateRequest,
  communicationController.deleteGroup.bind(communicationController),
);

// Alerts are announcements, so writing one needs the announcements permission:
// being allowed to chat must not allow broadcasting to the company.
// ── Alerts (Announcements) ───────────────────────────────────────────────────

// GET /api/communication/alerts
router.get(
  '/alerts',
  requirePermission('communication:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const { status, category } = req.query as Record<string, string | undefined>;
      const workspaceId = req.user!.workspaceId!;
      const where: any = { workspaceId, deletedAt: null, ...(await visibleAnnouncements(await announcementReader(req), workspaceId, db)) };
      if (status) where.status = status.toUpperCase();
      // The people who write alerts may read drafts, but this is the live feed.
      else where.OR = [{ status: 'PUBLISHED' }, { status: 'SCHEDULED', publishDate: { lte: new Date() } }];
      if (category) where.category = category;

      const rows = await (db as any).announcement.findMany({
        where,
        orderBy: [{ pinToTop: 'desc' }, { publishDate: 'desc' }],
        take: 50,
      });
      res.json(successResponse(rows, 'Alerts'));
    } catch (err) {
      logApiError(req, 'communication.alerts.GET', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// POST /api/communication/alerts
router.post(
  '/alerts',
  requirePermission('announcements:create'),
  body('title').notEmpty().withMessage('title is required'),
  body('body').notEmpty().withMessage('body is required'),
  body('category').optional().isString(),
  body('audience').optional().isString(),
  body('pinToTop').optional().isBoolean(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const { title, body: bodyText, category = 'news', audience = 'all', pinToTop = false } = req.body;

      const row = await (db as any).announcement.create({
        data: {
          workspaceId,
          title,
          body: bodyText,
          category,
          audience,
          pinToTop,
          status: 'PUBLISHED',
          authorId: req.user!.userId,
          publishDate: new Date(),
        },
      });
      notifyAudience(row, req.user!.userId, db).catch(() => {});
      res.status(201).json(successResponse(row, 'Alert created'));
    } catch (err) {
      logApiError(req, 'communication.alerts.POST', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// PUT /api/communication/alerts/:id
router.put(
  '/alerts/:id',
  requirePermission('announcements:edit'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).announcement.findFirst({
        where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null },
      });
      if (!existing) { res.status(404).json(errorResponse('Alert not found')); return; }

      const { title, body: bodyText, category, audience, pinToTop, status } = req.body;
      const data: any = {};
      if (title !== undefined) data.title = title;
      if (bodyText !== undefined) data.body = bodyText;
      if (category !== undefined) data.category = category;
      if (audience !== undefined) data.audience = audience;
      if (pinToTop !== undefined) data.pinToTop = pinToTop;
      if (status !== undefined) data.status = status.toUpperCase();

      const row = await (db as any).announcement.update({ where: { id }, data });
      res.json(successResponse(row, 'Alert updated'));
    } catch (err) {
      logApiError(req, 'communication.alerts.PUT', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// DELETE /api/communication/alerts/:id
router.delete(
  '/alerts/:id',
  requirePermission('announcements:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).announcement.findFirst({
        where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null },
      });
      if (!existing) { res.status(404).json(errorResponse('Alert not found')); return; }
      await (db as any).announcement.update({ where: { id }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Alert deleted'));
    } catch (err) {
      logApiError(req, 'communication.alerts.DELETE', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

export default router;
