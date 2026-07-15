import { Router } from 'express';
import { JobApplicationController } from '../controllers/jobApplicationController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new JobApplicationController();

router.use(authenticateToken);

router.get('/', requirePermission('job:view'), controller.list);
router.get('/:id', requirePermission('job:view'), controller.getById);

router.post('/', requirePermission('job:edit'), controller.create);
router.post('/bulk', requirePermission('job:delete'), controller.bulk);
router.patch('/:id', requirePermission('job:edit'), controller.update);
router.put('/:id', requirePermission('job:edit'), controller.update);
router.delete('/:id', requirePermission('job:delete'), controller.remove);

export default router;
