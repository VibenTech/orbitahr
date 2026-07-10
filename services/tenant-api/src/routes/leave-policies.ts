import { Router } from 'express';
import { LeavePolicyController } from '../controllers/leavePolicyController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new LeavePolicyController();

router.use(authenticateToken);

// Read — open to any authenticated workspace member (drives the Policies tab / eligibility checks).
router.get('/', controller.list);
router.get('/:id', controller.getById);

// Write — leave-policy rule cards are managed by HR/Admin.
router.post('/', requirePermission('settings:edit'), controller.create);
router.post('/bulk', requirePermission('settings:edit'), controller.bulk);
router.post('/:id/duplicate', requirePermission('settings:edit'), controller.duplicate);
router.patch('/:id', requirePermission('settings:edit'), controller.update);
router.put('/:id', requirePermission('settings:edit'), controller.update);
router.delete('/:id', requirePermission('settings:edit'), controller.remove);

export default router;
