import { Router } from 'express';
import { body, param } from 'express-validator';
import { ProjectController } from '../controllers/projectController';
import { authenticateToken, requireManagerOrAdmin } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const projectController = new ProjectController();

const validateCreate = [
  body('name').notEmpty().trim().isLength({ min: 1, max: 200 }).withMessage('Project name is required'),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('status').optional().isIn(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED', 'ARCHIVED']),
  body('departmentId').optional().isString(),
  body('startDate').optional().isISO8601().withMessage('Start date must be a valid date'),
  body('endDate').optional().isISO8601().withMessage('Due date must be a valid date'),
  body('budget').optional().isNumeric(),
  validateRequest,
];

const validateUpdate = [
  body('name').optional().trim().isLength({ min: 1, max: 200 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('status').optional().isIn(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED', 'ARCHIVED']),
  body('departmentId').optional(),
  body('startDate').optional().isISO8601(),
  body('endDate').optional().isISO8601(),
  body('budget').optional().isNumeric(),
  validateRequest,
];

const validateId = [
  param('id').isLength({ min: 1 }).withMessage('Valid project ID is required'),
  validateRequest,
];

const validateMember = [
  body('userId').isString().isLength({ min: 1 }).withMessage('Valid userId is required'),
  body('role').optional().isString().isLength({ min: 1, max: 50 }),
  validateRequest,
];

const validateMemberId = [
  param('userId').isLength({ min: 1 }).withMessage('Valid user ID is required'),
  validateRequest,
];

router.get('/my-tasks', authenticateToken, projectController.getMyTasks);
router.get('/', authenticateToken, projectController.getProjects);
router.post('/', authenticateToken, requireManagerOrAdmin, validateCreate, projectController.createProject);
router.get('/:id', authenticateToken, validateId, projectController.getProjectById);
router.put('/:id', authenticateToken, requireManagerOrAdmin, validateId, validateUpdate, projectController.updateProject);
router.patch('/:id/kanban-columns', authenticateToken, requireManagerOrAdmin, validateId, projectController.updateKanbanColumns);
router.patch('/:id/task-priorities', authenticateToken, requireManagerOrAdmin, validateId, projectController.updateTaskPriorities);
router.post('/:id/members', authenticateToken, requireManagerOrAdmin, validateId, validateMember, projectController.addProjectMember);
router.delete('/:id/members/:userId', authenticateToken, requireManagerOrAdmin, validateId, validateMemberId, projectController.removeProjectMember);
router.delete('/:id', authenticateToken, requireManagerOrAdmin, validateId, projectController.deleteProject);

export default router;
