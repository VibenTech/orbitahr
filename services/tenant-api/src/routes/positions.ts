import { Router } from 'express';
import { body } from 'express-validator';
import { PositionController } from '../controllers/positionController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new PositionController();

router.use(authenticateToken);

// bulk (ids/action) and setPermissions (permission array) are already validated
// inside their controllers; create/update only need name validation here.
const validateCreate = [
  body('name').isString().trim().notEmpty().withMessage('Name is required').isLength({ max: 120 }),
  body('description').optional({ nullable: true }).isString(),
  validateRequest,
];
const validateUpdate = [
  body('name').optional().isString().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 120 }),
  body('description').optional({ nullable: true }).isString(),
  validateRequest,
];

// Read — open to any authenticated workspace member (populates dropdowns).
router.get('/', controller.list);
router.get('/:id', controller.getById);
router.get('/:id/permissions', requirePermission('settings:view'), controller.getPermissions);

// Write — position master data is managed by HR/Admin (settings:edit).
router.post('/', requirePermission('settings:edit'), validateCreate, controller.create);
router.post('/bulk', requirePermission('settings:edit'), controller.bulk);
router.patch('/:id', requirePermission('settings:edit'), validateUpdate, controller.update);
router.put('/:id', requirePermission('settings:edit'), validateUpdate, controller.update);
router.put('/:id/permissions', requirePermission('settings:edit'), controller.setPermissions);
router.delete('/:id', requirePermission('settings:edit'), controller.remove);

export default router;
