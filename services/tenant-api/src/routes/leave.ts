import { Router } from 'express';
import { LeaveController } from '../controllers/leaveController';
import { authenticateToken, requirePermission, requireAnyPermission } from '../middleware/auth';

const router = Router();
const controller = new LeaveController();

router.use(authenticateToken);

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/', requirePermission('leave:view'), controller.list);
router.get('/:id', requirePermission('leave:view'), controller.getById);

// Write
router.post('/', requirePermission('leave:create'), controller.create);
router.post('/bulk', requirePermission('leave:delete'), controller.bulk);
router.post('/:id/cancel', requireAnyPermission(['leave:create', 'leave:edit']), controller.cancel);
// Patch also covers approve/reject (status: approved/rejected), which only needs leave:approve.
router.patch('/:id', requireAnyPermission(['leave:edit', 'leave:approve']), controller.update);
router.put('/:id', requireAnyPermission(['leave:edit', 'leave:approve']), controller.update);
router.delete('/:id', requirePermission('leave:delete'), controller.remove);

export default router;
