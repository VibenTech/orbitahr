import { Router } from 'express';
import { body } from 'express-validator';
import { LeaveTypeController } from '../controllers/leaveTypeController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new LeaveTypeController();

const validateCreate = [
  body('code').isString().trim().isLength({ min: 1, max: 40 }).withMessage('Code is required (40 characters or fewer)'),
  body('name').isString().trim().isLength({ min: 1, max: 60 }).withMessage('Name is required (60 characters or fewer)'),
  body('isPaid').optional().isBoolean().withMessage('isPaid must be a boolean'),
  body('isEncashable').optional().isBoolean().withMessage('isEncashable must be a boolean'),
  body('color').optional().isString().trim().notEmpty(),
  body('sortOrder').optional().isInt({ min: 0 }).withMessage('sortOrder must be zero or greater'),
  validateRequest,
];

const validateUpdate = [
  body('name').optional().isString().trim().isLength({ min: 1, max: 60 }).withMessage('Name must be 60 characters or fewer'),
  body('isPaid').optional().isBoolean().withMessage('isPaid must be a boolean'),
  body('isEncashable').optional().isBoolean().withMessage('isEncashable must be a boolean'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  body('sortOrder').optional().isInt({ min: 0 }).withMessage('sortOrder must be zero or greater'),
  validateRequest,
];

const validateBulk = [
  body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
  body('ids.*').isString().trim().notEmpty().withMessage('each id must be a non-empty string'),
  body('action').isIn(['delete', 'archive', 'restore']).withMessage('action must be delete, archive or restore'),
  validateRequest,
];

router.use(authenticateToken);

// Read — open to any authenticated workspace member (populates dropdowns).
router.get('/', controller.list);
router.get('/:id', controller.getById);

// Write — leave-type master data is managed by HR/Admin (settings:edit, same as
// Departments/Positions). The Leave module's UI gates these buttons on the same
// permission, so what's clickable matches what the API will accept.
router.post('/', requirePermission('settings:edit'), validateCreate, controller.create);
router.post('/bulk', requirePermission('settings:edit'), validateBulk, controller.bulk);
router.patch('/:id', requirePermission('settings:edit'), validateUpdate, controller.update);
router.put('/:id', requirePermission('settings:edit'), validateUpdate, controller.update);
router.delete('/:id', requirePermission('settings:edit'), controller.remove);

export default router;
