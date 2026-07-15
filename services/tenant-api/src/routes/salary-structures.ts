import { Router } from 'express';
import { body } from 'express-validator';
import { SalaryStructureController } from '../controllers/salaryStructureController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new SalaryStructureController();

router.use(authenticateToken);

// Component amounts are multiplied into integer cents, so a non-numeric amount
// would become NaN in the DB — validate item shape at the edge.
const componentItemRules = [
  body('components').optional().isArray().withMessage('components must be an array'),
  body('components.*.componentId').isString().trim().notEmpty().withMessage('component componentId is required'),
  body('components.*.amount').optional().isFloat().withMessage('component amount must be a number'),
];
const validateCreate = [
  body('name').isString().trim().notEmpty().withMessage('Name is required'),
  body('description').optional({ nullable: true }).isString(),
  ...componentItemRules,
  validateRequest,
];
const validateUpdate = [
  body('name').optional().isString().trim().notEmpty().withMessage('Name cannot be empty'),
  body('description').optional({ nullable: true }).isString(),
  ...componentItemRules,
  validateRequest,
];
const validateSetComponents = [
  body('components').isArray().withMessage('components must be an array'),
  body('components.*.componentId').isString().trim().notEmpty().withMessage('component componentId is required'),
  body('components.*.amount').optional().isFloat().withMessage('component amount must be a number'),
  validateRequest,
];

router.get('/', requirePermission('payroll:view'), controller.list);
router.get('/:id', requirePermission('payroll:view'), controller.getById);

router.post('/', requirePermission('payroll:edit'), validateCreate, controller.create);
router.patch('/:id', requirePermission('payroll:edit'), validateUpdate, controller.update);
router.put('/:id', requirePermission('payroll:edit'), validateUpdate, controller.update);
router.put('/:id/components', requirePermission('payroll:edit'), validateSetComponents, controller.setComponents);
router.delete('/:id', requirePermission('payroll:delete'), controller.remove);

export default router;
