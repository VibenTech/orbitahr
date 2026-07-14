import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { WorkspaceController } from '../controllers/workspaceController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new WorkspaceController();

router.use(authenticateToken);

const nullableString = (val: unknown) => val === null || typeof val === 'string';

// RBAC-B7: routed through the workspace RBAC module. Super Admins pass
// automatically (requirePermission treats isSuperAdmin as an open grant);
// tenants can delegate any of these structural actions to custom roles
// via Roles & Permissions.

router.get('/', requirePermission('workspace:view'), controller.list);

// Any authenticated member may read their own active workspace's details —
// this feeds the Settings → General tab. Registered before /:id routes so
// "current" is never captured as an id.
router.get('/current', controller.current);

router.post(
  '/',
  requirePermission('workspace:create'),
  [
    body('name').isString().trim().notEmpty().withMessage('Workspace name is required').isLength({ max: 100 }).withMessage('Workspace name must be 100 characters or fewer'),
    body('description').optional({ nullable: true }).custom(nullableString).withMessage('Description must be string or null'),
    body('timezone').optional({ nullable: true }).custom(nullableString).withMessage('Timezone must be string or null'),
    validateRequest,
  ],
  controller.create,
);

router.patch(
  '/:id',
  requirePermission('workspace:edit'),
  [
    param('id').isString().notEmpty(),
    body('name').optional().isString().trim().notEmpty().withMessage('Workspace name cannot be empty').isLength({ max: 100 }).withMessage('Workspace name must be 100 characters or fewer'),
    body('description').optional({ nullable: true }).custom(nullableString).withMessage('Description must be string or null'),
    body('timezone').optional({ nullable: true }).custom(nullableString).withMessage('Timezone must be string or null'),
    body('slug').not().exists().withMessage('Slug cannot be changed'),
    validateRequest,
  ],
  controller.update,
);

router.post(
  '/:id/set-default',
  requirePermission('workspace:edit'),
  [param('id').isString().notEmpty(), validateRequest],
  controller.setDefault,
);

router.get(
  '/:id/delete-impact',
  requirePermission('workspace:delete'),
  [
    param('id').isString().notEmpty(),
    query('targetId').optional().isString().notEmpty(),
    validateRequest,
  ],
  controller.deleteImpact,
);

router.delete(
  '/:id',
  requirePermission('workspace:delete'),
  [
    param('id').isString().notEmpty(),
    body('mode').isIn(['purge', 'migrate']).withMessage("mode must be 'purge' or 'migrate'"),
    body('targetWorkspaceId')
      .if(body('mode').equals('migrate'))
      .isString()
      .notEmpty()
      .withMessage('targetWorkspaceId is required for migrate mode')
      .custom((v, { req }) => v !== req.params?.id)
      .withMessage('Target workspace cannot be the workspace being deleted'),
    validateRequest,
  ],
  controller.remove,
);

export default router;
