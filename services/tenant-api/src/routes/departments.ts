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

const departmentWriteValidation = [
  body('name').notEmpty().withMessage('Name is required'),
  body('parentId').optional().isString(),
];

// Read — open to any authenticated workspace member (populates dropdowns).
router.get('/', paginationValidation, validateRequest, controller.list);
router.get('/:id', controller.getById);

// Write — department master data is managed by HR/Admin (settings:edit).
router.post('/', requirePermission('settings:edit'), departmentWriteValidation, validateRequest, controller.create);
router.post('/bulk', requirePermission('settings:edit'), controller.bulk);
router.patch('/:id', requirePermission('settings:edit'), departmentWriteValidation, validateRequest, controller.update);
router.put('/:id', requirePermission('settings:edit'), departmentWriteValidation, validateRequest, controller.update);
router.delete('/:id', requirePermission('settings:edit'), controller.remove);

export default router;
