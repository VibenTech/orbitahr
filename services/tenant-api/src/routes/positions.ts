import { Router } from 'express';
import { PositionController } from '../controllers/positionController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new PositionController();

router.use(authenticateToken);

// Read — open to any authenticated workspace member (populates dropdowns).
router.get('/', controller.list);
router.get('/:id', controller.getById);
router.get('/:id/permissions', requirePermission('settings:view'), controller.getPermissions);

// Write — position master data is managed by HR/Admin (settings:edit).
router.post('/', requirePermission('settings:edit'), controller.create);
router.post('/bulk', requirePermission('settings:edit'), controller.bulk);
router.patch('/:id', requirePermission('settings:edit'), controller.update);
router.put('/:id', requirePermission('settings:edit'), controller.update);
router.put('/:id/permissions', requirePermission('settings:edit'), controller.setPermissions);
router.delete('/:id', requirePermission('settings:edit'), controller.remove);

export default router;
