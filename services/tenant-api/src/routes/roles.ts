import { Router } from 'express';
import { body } from 'express-validator';
import { roleController } from '../controllers/roleController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();

router.use(authenticateToken);

// The controller deep-validates each permission (parsePermissions →
// validatePermissionInput) and enforces the C-7 grant ceiling; these chains
// give an early 400 for structurally-bad bodies before that runs.
const validateCreate = [
  body('name').isString().trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('description').optional({ nullable: true }).isString(),
  body('permissions').optional().isArray().withMessage('permissions must be an array'),
  validateRequest,
];
const validateUpdate = [
  body('name').optional().isString().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 100 }),
  body('description').optional({ nullable: true }).isString(),
  body('permissions').optional().isArray().withMessage('permissions must be an array'),
  validateRequest,
];
const validateAssign = [body('userId').isString().trim().notEmpty().withMessage('userId is required'), validateRequest];
const validateUnassign = [
  body('userId').isString().trim().notEmpty().withMessage('userId is required'),
  body('roleId').isString().trim().notEmpty().withMessage('roleId is required'),
  validateRequest,
];

// Read — settings viewers (populates role pickers, the RBAC admin screens).
router.get('/', requirePermission('settings:view'), roleController.list);
router.get('/preview', requirePermission('settings:view'), roleController.preview);
router.get('/:id', requirePermission('settings:view'), roleController.getById);

// Write — role catalog + assignment is managed by HR/Admin (settings:edit).
router.post('/', requirePermission('settings:edit'), validateCreate, roleController.create);
router.post('/unassign', requirePermission('settings:edit'), validateUnassign, roleController.unassign);
router.post('/:id/duplicate', requirePermission('settings:edit'), roleController.duplicate);
router.post('/:id/assign', requirePermission('settings:edit'), validateAssign, roleController.assign);
router.patch('/:id', requirePermission('settings:edit'), validateUpdate, roleController.update);
router.put('/:id', requirePermission('settings:edit'), validateUpdate, roleController.update);
router.delete('/:id', requirePermission('settings:edit'), roleController.remove);

export default router;
