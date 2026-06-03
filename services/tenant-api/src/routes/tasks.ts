import { Router } from 'express';
import { body, param } from 'express-validator';
import { TaskController } from '../controllers/taskController';
import { authenticateToken } from '../middleware/auth';
import { requireProjectAccess } from '../middleware/projectAuth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const taskController = new TaskController();

const validateTaskId = [
  param('id').isUUID().withMessage('Valid task ID is required'),
  validateRequest,
];

const validateCreate = [
  body('title').trim().notEmpty().isLength({ max: 200 }).withMessage('Title is required'),
  body('description').optional().trim().isLength({ max: 2000 }),
  body('status').optional().isString().trim().isLength({ max: 50 }),
  body('priority').optional().isString().trim().isLength({ max: 50 }),
  body('tags').optional().isArray(),
  body('subtasks').optional().isArray(),
  body('dueDate').optional().isISO8601(),
  body('projectId').isUUID().withMessage('Valid project ID is required'),
  body('assignedUserIds').optional().isArray(),
  validateRequest,
];

const validateUpdate = [
  body('title').optional().trim().notEmpty().isLength({ max: 200 }),
  body('description').optional().trim().isLength({ max: 2000 }),
  body('status').optional().isString().trim().isLength({ max: 50 }),
  body('priority').optional().isString().trim().isLength({ max: 50 }),
  body('tags').optional().isArray(),
  body('subtasks').optional().isArray(),
  body('dueDate').optional(),
  body('assignedUserIds').optional().isArray(),
  validateRequest,
];

// Bulk operations — must be before /:id routes
router.put(
  '/bulk/status',
  authenticateToken,
  [
    body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
    body('status').trim().notEmpty().withMessage('status is required'),
    validateRequest,
  ],
  taskController.bulkUpdateStatus,
);

router.delete(
  '/bulk',
  authenticateToken,
  [
    body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
    validateRequest,
  ],
  taskController.bulkDelete,
);

router.post(
  '/bulk/move',
  authenticateToken,
  [
    body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
    body('targetProjectId').isUUID().withMessage('targetProjectId is required'),
    validateRequest,
  ],
  taskController.bulkMoveTasks,
);

const validateProjectId = [param('projectId').isUUID().withMessage('projectId must be a valid UUID'), validateRequest];

// SSE stream — must be before /:id routes
router.get('/project/:projectId/stream', authenticateToken, validateProjectId, requireProjectAccess('VIEWER'), taskController.streamProjectTasks);

// Task CRUD
router.get('/project/:projectId', authenticateToken, validateProjectId, requireProjectAccess('VIEWER'), taskController.getTasksByProject);
router.get('/:id', authenticateToken, validateTaskId, requireProjectAccess('VIEWER'), taskController.getTaskById);
router.post('/', authenticateToken, validateCreate, requireProjectAccess('COLLABORATOR'), taskController.createTask);
router.put('/:id', authenticateToken, validateTaskId, requireProjectAccess('COLLABORATOR'), validateUpdate, taskController.updateTask);
router.delete('/:id', authenticateToken, validateTaskId, requireProjectAccess('COLLABORATOR'), taskController.deleteTask);

// Comments
router.post(
  '/:id/comments',
  authenticateToken,
  [
    param('id').isUUID(),
    body('content').trim().notEmpty().isLength({ max: 2000 }),
    validateRequest,
  ],
  requireProjectAccess('COMMENTER'),
  taskController.addComment,
);
router.delete(
  '/:id/comments/:commentId',
  authenticateToken,
  param('commentId').isUUID().withMessage('commentId must be a valid UUID'),
  validateRequest,
  requireProjectAccess('COMMENTER'),
  taskController.deleteComment,
);

export default router;
