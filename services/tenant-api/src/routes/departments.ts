import { Router } from 'express';
import { SettingsController } from '../controllers/settingsController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { body, param, query } from 'express-validator';
import { validateRequest } from '../middleware/validation';

const router = Router();
const settingsController = new SettingsController();

// Validation middleware
const validateCreateDepartment = [
  body('name').notEmpty().trim().isLength({ min: 1, max: 100 }).withMessage('Department name is required and must be less than 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('managerId').optional().custom((value) => {
    if (value === null || value === undefined || value === '') {
      return true; // Allow null, undefined, or empty string
    }
    if (typeof value === 'string' && value.length > 0) {
      return true; // Allow valid string
    }
    throw new Error('Valid manager ID is required');
  }),
  validateRequest
];

const validateUpdateDepartment = [
  body('name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Department name must be less than 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('managerId').optional().custom((value) => {
    if (value === null || value === undefined || value === '') {
      return true; // Allow null, undefined, or empty string
    }
    if (typeof value === 'string' && value.length > 0) {
      return true; // Allow valid string
    }
    throw new Error('Valid manager ID is required');
  }),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  validateRequest
];

const validateDepartmentId = [
  param('id').isLength({ min: 1 }).withMessage('Valid department ID is required'),
  validateRequest
];




router.get('/', authenticateToken, settingsController.getDepartments);


router.post('/', authenticateToken, requirePermission('settings:edit'), validateCreateDepartment, settingsController.createDepartment);


router.get('/:id', authenticateToken, validateDepartmentId, settingsController.getDepartmentById);


router.put('/:id', authenticateToken, requirePermission('settings:edit'), validateDepartmentId, validateUpdateDepartment, settingsController.updateDepartment);


router.delete('/:id', authenticateToken, requirePermission('settings:edit'), validateDepartmentId, settingsController.deleteDepartment);

export default router;
