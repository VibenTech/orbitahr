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

// Generic status-change entry point (mirrors approve/reject below) — the
// module UI's bulk/single-row actions call this rather than the dedicated
// routes, so it carries the same approve-permission gate.
router.patch('/:id', requirePermission('leave-encashment:approve'), controller.update);
router.put('/:id', requirePermission('leave-encashment:approve'), controller.update);

// Self-service cancel + HR/Admin approve/reject
router.post('/:id/cancel', controller.cancel);
router.post('/:id/approve', requirePermission('leave-encashment:approve'), (req, res) => controller.transition(req, res, 'APPROVED'));
router.post('/:id/reject', requirePermission('leave-encashment:approve'), (req, res) => controller.transition(req, res, 'REJECTED'));

export default router;
