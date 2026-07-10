import { Router } from 'express';
import { PayrollComponentController } from '../controllers/payrollComponentController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new PayrollComponentController();

router.use(authenticateToken);

// Read — open to any authenticated workspace member (populates structure builders).
router.get('/', controller.list);
router.get('/:id', controller.getById);

// Write — HR/Admin (settings:edit — component catalog is tenant-wide config).
router.post('/', requirePermission('settings:edit'), controller.create);
router.post('/bulk', requirePermission('settings:edit'), controller.bulk);
router.patch('/:id', requirePermission('settings:edit'), controller.update);
router.put('/:id', requirePermission('settings:edit'), controller.update);
router.delete('/:id', requirePermission('settings:edit'), controller.remove);

export default router;
