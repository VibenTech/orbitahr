import { Router } from 'express';
import { BiometricController } from '../controllers/biometricController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new BiometricController();

router.use(authenticateToken);

router.get('/logs', requirePermission('biometric:view'), controller.logs);
router.get('/', requirePermission('biometric:view'), controller.list);
router.get('/:id', requirePermission('biometric:view'), controller.getById);

router.post('/', requirePermission('biometric:create'), controller.create);
router.post('/bulk', requirePermission('biometric:delete'), controller.bulk);
router.patch('/:id', requirePermission('biometric:edit'), controller.update);
router.put('/:id', requirePermission('biometric:edit'), controller.update);
router.delete('/:id', requirePermission('biometric:delete'), controller.remove);

export default router;
