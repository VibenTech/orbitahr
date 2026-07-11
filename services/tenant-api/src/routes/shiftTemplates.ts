import { Router } from 'express';
import { ShiftTemplateController } from '../controllers/shiftTemplateController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new ShiftTemplateController();

router.use(authenticateToken);

router.get('/', requirePermission('schedules:view'), controller.list);
router.get('/:id', requirePermission('schedules:view'), controller.getById);

router.post('/', requirePermission('schedules:create'), controller.create);
router.post('/bulk', requirePermission('schedules:delete'), controller.bulk);
router.post('/:id/apply', requirePermission('schedules:edit'), controller.apply);
router.patch('/:id', requirePermission('schedules:edit'), controller.update);
router.put('/:id', requirePermission('schedules:edit'), controller.update);
router.delete('/:id', requirePermission('schedules:delete'), controller.remove);

export default router;
