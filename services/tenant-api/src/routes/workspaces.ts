import { Router } from 'express';
import { WorkspaceController } from '../controllers/workspaceController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new WorkspaceController();

router.use(authenticateToken);

// RBAC-B7: routed through the workspace RBAC module (schema.prisma's
// RbacModule enum already had this value; it was just never wired to
// RBAC_MODULE_IDS or this route). Super Admins still pass — requirePermission
// treats isSuperAdmin as an open grant — but a tenant can now also delegate
// this tenant-wide structural action to a custom role via Roles & Permissions.
router.post('/', requirePermission('workspace:create'), controller.create);

export default router;
