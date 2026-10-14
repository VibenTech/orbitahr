import { Router } from 'express';
import { body, query } from 'express-validator';
import { DepartmentController } from '../controllers/departmentController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new DepartmentController();

router.use(authenticateToken);

const paginationValidation = [
  query('limit').optional().isInt({ min: 1, max: 200 }),
  query('offset').optional().isInt({ min: 0 }),
];

const validateCreate = [
  body('name').isString().trim().notEmpty().withMessage('Name is required'),
  body('description').optional({ nullable: true }).isString().withMessage('Description must be a string or null'),
  body('headEmployeeId').optional({ nullable: true }).isString().withMessage('Head employee ID must be a string or null'),
  body('parentId').optional({ nullable: true }).isString().withMessage('Parent ID must be a string or null'),
];

const validateUpdate = [
  body('name').optional().isString().trim().notEmpty().withMessage('Name cannot be empty'),
  body('description').optional({ nullable: true }).isString().withMessage('Description must be a string or null'),
  body('headEmployeeId').optional({ nullable: true }).isString().withMessage('Head employee ID must be a string or null'),
  body('parentId').optional({ nullable: true }).isString().withMessage('Parent ID must be a string or null'),
];

// Read — open to any authenticated workspace member (populates dropdowns).
router.get('/', paginationValidation, validateRequest, controller.list);
router.get('/:id', controller.getById);

// Write — department master data is managed by HR/Admin (settings:edit).
router.post('/', requirePermission('settings:edit'), validateCreate, validateRequest, controller.create);
router.post('/bulk', requirePermission('settings:edit'), controller.bulk);
router.patch('/:id', requirePermission('settings:edit'), validateUpdate, validateRequest, controller.update);
router.put('/:id', requirePermission('settings:edit'), validateUpdate, validateRequest, controller.update);
router.delete('/:id', requirePermission('settings:edit'), controller.remove);

export default router;
