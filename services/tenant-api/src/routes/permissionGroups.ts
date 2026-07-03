import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { PermissionGroupController } from '../controllers/permissionGroupController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new PermissionGroupController();

const validateQuery = [
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100'),
  query('search').optional().isString(),
];

const validateCreate = [
  body('name')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('name is required and must be a non-empty string'),
  body('description').optional().isString().trim(),
  body('permissionIds')
    .optional()
    .isArray()
    .withMessage('permissionIds must be an array of strings')
    .custom((val) => {
      if (val && !val.every((item: any) => typeof item === 'string')) {
        throw new Error('Every permission ID must be a string');
      }
      return true;
    }),
];

const validateUpdate = [
  param('id').isUUID().withMessage('id must be a valid UUID'),
  body('name').optional().isString().trim().notEmpty().withMessage('name cannot be empty'),
  body('description').optional().isString().trim(),
  body('permissionIds')
    .optional()
    .isArray()
    .withMessage('permissionIds must be an array of strings')
    .custom((val) => {
      if (val && !val.every((item: any) => typeof item === 'string')) {
        throw new Error('Every permission ID must be a string');
      }
      return true;
    }),
];

const validateId = [
  param('id').isUUID().withMessage('id must be a valid UUID'),
];

router.get(
  '/',
  authenticateToken,
  requirePermission('roles:manage') as any,
  validateQuery,
  controller.getPermissionGroups
);

router.get(
  '/:id',
  authenticateToken,
  requirePermission('roles:manage') as any,
  validateId,
  controller.getPermissionGroupById
);

router.post(
  '/',
  authenticateToken,
  requirePermission('roles:manage') as any,
  validateCreate,
  controller.createPermissionGroup
);

router.put(
  '/:id',
  authenticateToken,
  requirePermission('roles:manage') as any,
  validateUpdate,
  controller.updatePermissionGroup
);

router.delete(
  '/:id',
  authenticateToken,
  requirePermission('roles:manage') as any,
  validateId,
  controller.deletePermissionGroup
);

export default router;
