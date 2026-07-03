import { Router } from 'express';
import { body, param } from 'express-validator';
import { UserPermissionController } from '../controllers/userPermissionController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new UserPermissionController();

const validateUserId = [
  param('userId').notEmpty().withMessage('userId must not be empty'),
];

const validateGrant = [
  body('userId').notEmpty().withMessage('userId must not be empty'),
  body('permissionId').notEmpty().withMessage('permissionId must not be empty'),
  body('expiresAt')
    .optional({ nullable: true })
    .isISO8601()
    .withMessage('expiresAt must be a valid ISO 8601 date string'),
];

const validateRevoke = [
  body('userId').notEmpty().withMessage('userId must not be empty'),
  body('permissionId').notEmpty().withMessage('permissionId must not be empty'),
];

router.get(
  '/:userId',
  authenticateToken,
  requirePermission('roles:manage') as any,
  validateUserId,
  controller.getUserOverrides
);

router.post(
  '/grant',
  authenticateToken,
  requirePermission('roles:manage') as any,
  validateGrant,
  controller.grantOverride
);

router.post(
  '/revoke',
  authenticateToken,
  requirePermission('roles:manage') as any,
  validateRevoke,
  controller.revokeOverride
);

export default router;
