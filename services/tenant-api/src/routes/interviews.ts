import { Router } from 'express';
import { InterviewController } from '../controllers/interviewController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new InterviewController();

router.use(authenticateToken);

router.get('/', requirePermission('interviews:view'), controller.list);
router.get('/:id', requirePermission('interviews:view'), controller.getById);

router.post('/', requirePermission('interviews:create'), controller.create);
router.post('/bulk', requirePermission('interviews:delete'), controller.bulk);
router.patch('/:id', requirePermission('interviews:edit'), controller.update);
router.put('/:id', requirePermission('interviews:edit'), controller.update);
router.delete('/:id', requirePermission('interviews:delete'), controller.remove);

export default router;
