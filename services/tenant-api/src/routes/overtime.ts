import { Router } from 'express';
import { OvertimeController } from '../controllers/overtimeController';
import { authenticateToken, requirePermission, requireAnyPermission } from '../middleware/auth';

const router = Router();
const controller = new OvertimeController();

router.use(authenticateToken);

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/policy', requirePermission('overtime:view'), controller.getPolicy);
router.get('/', requirePermission('overtime:view'), controller.list);
router.get('/:id', requirePermission('overtime:view'), controller.getById);

// Write
router.post('/', requirePermission('overtime:create'), controller.create);
router.post('/bulk', requirePermission('overtime:delete'), controller.bulk);
// Patch also covers approve/reject (status: approved/rejected), which only needs overtime:approve.
router.patch('/:id', requireAnyPermission(['overtime:edit', 'overtime:approve']), controller.update);
router.put('/:id', requireAnyPermission(['overtime:edit', 'overtime:approve']), controller.update);
router.delete('/:id', requirePermission('overtime:delete'), controller.remove);

export default router;
