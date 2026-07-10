import { Router } from 'express';
import { LeaveBalanceController } from '../controllers/leaveBalanceController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new LeaveBalanceController();

router.use(authenticateToken);

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/', requirePermission('leave:view'), controller.list);
router.get('/:id', requirePermission('leave:view'), controller.getById);

// Write — manual balance adjustments (HR/Admin).
router.post('/', requirePermission('leave:edit'), controller.create);
router.post('/bulk', requirePermission('leave:edit'), controller.bulk);
router.patch('/:id', requirePermission('leave:edit'), controller.update);
router.put('/:id', requirePermission('leave:edit'), controller.update);
router.delete('/:id', requirePermission('leave:edit'), controller.remove);

export default router;
