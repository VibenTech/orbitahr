import { Router } from 'express';
import { body, param } from 'express-validator';
import { SpaceController } from '../controllers/spaceController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const spaceController = new SpaceController();

const validateCreate = [
  body('name').notEmpty().trim().isLength({ min: 1, max: 200 }).withMessage('Space name is required'),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('color').optional().trim().isLength({ max: 50 }),
  body('icon').optional().trim().isLength({ max: 50 }),
  validateRequest,
];

const validateUpdate = [
  body('name').optional().trim().isLength({ min: 1, max: 200 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('color').optional().trim().isLength({ max: 50 }),
  body('icon').optional().trim().isLength({ max: 50 }),
  body('isActive').optional().isBoolean(),
  validateRequest,
];

const validateId = [
  param('id').isLength({ min: 1 }).withMessage('Valid space ID is required'),
  validateRequest,
];

router.get('/', authenticateToken, spaceController.getSpaces);
router.post('/', authenticateToken, requirePermission('projects:create'), validateCreate, spaceController.createSpace);
router.get('/:id', authenticateToken, validateId, spaceController.getSpaceById);
router.put('/:id', authenticateToken, requirePermission('projects:edit'), validateId, validateUpdate, spaceController.updateSpace);
router.delete('/:id', authenticateToken, requirePermission('projects:delete'), validateId, spaceController.deleteSpace);

export default router;
