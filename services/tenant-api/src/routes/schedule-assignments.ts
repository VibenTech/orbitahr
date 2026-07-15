import { Router } from 'express';
import { ScheduleAssignmentController } from '../controllers/scheduleAssignmentController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new ScheduleAssignmentController();

router.use(authenticateToken);

router.get('/', requirePermission('schedules:view'), controller.list);
router.get('/:id', requirePermission('schedules:view'), controller.getById);

router.post('/', requirePermission('schedules:edit'), controller.create);
router.post('/bulk', requirePermission('schedules:delete'), controller.bulk);
router.patch('/:id', requirePermission('schedules:edit'), controller.update);
router.put('/:id', requirePermission('schedules:edit'), controller.update);
router.delete('/:id', requirePermission('schedules:delete'), controller.remove);

export default router;
