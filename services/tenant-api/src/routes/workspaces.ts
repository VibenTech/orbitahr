import { Router } from 'express';
import { WorkspaceController } from '../controllers/workspaceController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const controller = new WorkspaceController();

router.use(authenticateToken);

// Create is Super-Admin-gated inside the controller (no dedicated RBAC
// module exists for this tenant-wide structural action).
router.post('/', controller.create);

export default router;
