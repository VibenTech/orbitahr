import { Router } from 'express';
import { LeaveEncashmentController } from '../controllers/leaveEncashmentController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new LeaveEncashmentController();

router.use(authenticateToken);

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/', requirePermission('leave-encashment:view'), controller.list);
router.get('/:id', requirePermission('leave-encashment:view'), controller.getById);

// Write
router.post('/', requirePermission('leave-encashment:create'), controller.create);
router.post('/bulk', requirePermission('leave-encashment:delete'), controller.bulk);
router.delete('/:id', requirePermission('leave-encashment:delete'), controller.remove);

// Self-service cancel + HR/Admin approve/reject
router.post('/:id/cancel', controller.cancel);
router.post('/:id/approve', requirePermission('leave-encashment:approve'), (req, res) => controller.transition(req, res, 'APPROVED'));
router.post('/:id/reject', requirePermission('leave-encashment:approve'), (req, res) => controller.transition(req, res, 'REJECTED'));

export default router;
