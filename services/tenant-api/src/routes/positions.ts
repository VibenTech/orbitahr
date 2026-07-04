import { Router } from 'express';
import { body, param } from 'express-validator';
import { PositionController } from '../controllers/positionController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const positionController = new PositionController();

// Validation middleware
const nullableId = (value: unknown) => {
  if (value === null || value === undefined || value === '') return true;
  if (typeof value === 'string' && value.length > 0) return true;
  throw new Error('Must be a valid ID or null');
};

const validateCreatePosition = [
  body('title').notEmpty().trim().isLength({ min: 1, max: 100 }).withMessage('Position title is required and must be less than 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('departmentId').optional().custom(nullableId),
  body('roleId').optional().custom(nullableId),
  body('permissionIds').optional().isArray().withMessage('permissionIds must be an array'),
  body('permissionGroupIds').optional().isArray().withMessage('permissionGroupIds must be an array'),
  validateRequest
];

const validateUpdatePosition = [
  body('title').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Position title must be less than 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('departmentId').optional().custom(nullableId),
  body('roleId').optional().custom(nullableId),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  body('permissionIds').optional().isArray().withMessage('permissionIds must be an array'),
  body('permissionGroupIds').optional().isArray().withMessage('permissionGroupIds must be an array'),
  validateRequest
];

const validatePositionId = [
  param('id').isLength({ min: 1 }).withMessage('Valid position ID is required'),
  validateRequest
];




router.get('/', authenticateToken, positionController.getPositions);


router.get('/:id', authenticateToken, validatePositionId, positionController.getPositionById);


router.post('/', authenticateToken, requirePermission('roles:manage'), validateCreatePosition, positionController.createPosition);


router.put('/:id', authenticateToken, requirePermission('roles:manage'), validatePositionId, validateUpdatePosition, positionController.updatePosition);


router.delete('/:id', authenticateToken, requirePermission('roles:manage'), validatePositionId, positionController.deletePosition);

export default router;
