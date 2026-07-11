import { Router } from 'express';
import { roleController } from '../controllers/roleController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();

router.use(authenticateToken);

// Read — settings viewers (populates role pickers, the RBAC admin screens).
router.get('/', requirePermission('settings:view'), roleController.list);
router.get('/preview', requirePermission('settings:view'), roleController.preview);
router.get('/:id', requirePermission('settings:view'), roleController.getById);

// Write — role catalog + assignment is managed by HR/Admin (settings:edit).
router.post('/', requirePermission('settings:edit'), roleController.create);
router.post('/unassign', requirePermission('settings:edit'), roleController.unassign);
router.post('/:id/duplicate', requirePermission('settings:edit'), roleController.duplicate);
router.post('/:id/assign', requirePermission('settings:edit'), roleController.assign);
router.patch('/:id', requirePermission('settings:edit'), roleController.update);
router.put('/:id', requirePermission('settings:edit'), roleController.update);
router.delete('/:id', requirePermission('settings:edit'), roleController.remove);

export default router;
