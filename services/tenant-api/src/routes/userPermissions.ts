import { Router } from 'express';
import { body, param } from 'express-validator';
import { UserPermissionController } from '../controllers/userPermissionController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new UserPermissionController();

const validateUserId = [
  param('userId').isUUID().withMessage('userId must be a valid UUID'),
];

const validateGrant = [
  body('userId').isUUID().withMessage('userId must be a valid UUID'),
  body('permissionId').isUUID().withMessage('permissionId must be a valid UUID'),
  body('expiresAt')
    .optional({ nullable: true })
    .isISO8601()
    .withMessage('expiresAt must be a valid ISO 8601 date string'),
];

const validateRevoke = [
  body('userId').isUUID().withMessage('userId must be a valid UUID'),
  body('permissionId').isUUID().withMessage('permissionId must be a valid UUID'),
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
