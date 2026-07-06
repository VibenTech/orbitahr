import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { CommunicationController } from '../controllers/communicationController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const communicationController = new CommunicationController();

router.use(authenticateToken);

router.get('/teammates', communicationController.getTeammates.bind(communicationController));

// Direct messages (static paths before :peerId)
router.get('/messages/direct/threads', communicationController.listDirectThreads.bind(communicationController));

router.patch(
  '/messages/direct/read',
  body('peerId').notEmpty().withMessage('peerId is required'),
  validateRequest,
  communicationController.markDirectThreadRead.bind(communicationController),
);

router.get(
  '/messages/direct/:peerId',
  param('peerId').notEmpty().withMessage('Peer user ID is required'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 200 }).withMessage('Limit must be between 1 and 200'),
  validateRequest,
  communicationController.getDirectMessages.bind(communicationController),
);

router.post(
  '/messages',
  body('content').notEmpty().trim().isLength({ min: 1, max: 4000 }).withMessage('Message content is required (max 4000 chars)'),
  body('receiverId').optional().isString(),
  body('groupId').optional().isString(),
  validateRequest,
  communicationController.sendMessage.bind(communicationController),
);

router.patch(
  '/messages/:messageId/read',
  param('messageId').notEmpty().withMessage('Message ID is required'),
  validateRequest,
  communicationController.markAsRead.bind(communicationController),
);

// Groups
router.get('/groups', communicationController.getGroups.bind(communicationController));

router.get(
  '/groups/:groupId',
  param('groupId').notEmpty().withMessage('Group ID is required'),
  validateRequest,
  communicationController.getGroup.bind(communicationController),
);

router.post(
  '/groups',
  body('name').notEmpty().trim().isLength({ min: 1, max: 100 }).withMessage('Group name is required'),
  body('description').optional().trim().isLength({ max: 500 }),
  body('memberIds').optional().isArray().withMessage('memberIds must be an array'),
  validateRequest,
  communicationController.createGroup.bind(communicationController),
);

router.post(
  '/groups/channel/department/:departmentId',
  param('departmentId').notEmpty(),
  validateRequest,
  communicationController.ensureDepartmentChannel.bind(communicationController),
);

router.post(
  '/groups/channel/project/:projectId',
  param('projectId').notEmpty(),
  validateRequest,
  communicationController.ensureProjectChannel.bind(communicationController),
);

router.get(
  '/groups/:groupId/messages',
  param('groupId').notEmpty().withMessage('Group ID is required'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 200 }).withMessage('Limit must be between 1 and 200'),
  validateRequest,
  communicationController.getGroupMessages.bind(communicationController),
);

router.patch(
  '/groups/:groupId/read',
  param('groupId').notEmpty().withMessage('Group ID is required'),
  validateRequest,
  communicationController.markGroupChannelRead.bind(communicationController),
);

router.post(
  '/groups/:groupId/members',
  param('groupId').notEmpty().withMessage('Group ID is required'),
  body('userId').notEmpty().withMessage('User ID is required'),
  validateRequest,
  communicationController.addGroupMember.bind(communicationController),
);

router.delete(
  '/groups/:groupId/members/:userId',
  param('groupId').notEmpty().withMessage('Group ID is required'),
  param('userId').notEmpty().withMessage('User ID is required'),
  validateRequest,
  communicationController.removeGroupMember.bind(communicationController),
);

router.delete(
  '/messages/direct/:peerId',
  requirePermission('communication:chat:delete') as any,
  param('peerId').notEmpty().withMessage('Peer user ID is required'),
  validateRequest,
  communicationController.deleteDirectChat.bind(communicationController),
);

router.put(
  '/groups/:groupId',
  param('groupId').notEmpty().withMessage('Group ID is required'),
  body('name').optional().trim().isLength({ min: 1, max: 100 }),
  body('description').optional().trim().isLength({ max: 500 }),
  body('onlyAdminsCanPost').optional().isBoolean(),
  validateRequest,
  communicationController.updateGroup.bind(communicationController),
);

router.delete(
  '/groups/:groupId',
  param('groupId').notEmpty().withMessage('Group ID is required'),
  validateRequest,
  communicationController.deleteGroup.bind(communicationController),
);

export default router;
