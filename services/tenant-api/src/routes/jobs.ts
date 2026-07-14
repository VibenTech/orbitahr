import { Router } from 'express';
import { JobController } from '../controllers/jobController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new JobController();

router.use(authenticateToken);

router.get('/', requirePermission('job:view'), controller.list);
router.get('/:id', requirePermission('job:view'), controller.getById);

router.post('/', requirePermission('job:create'), controller.create);
router.post('/bulk', requirePermission('job:delete'), controller.bulk);
router.patch('/:id', requirePermission('job:edit'), controller.update);
router.put('/:id', requirePermission('job:edit'), controller.update);
router.delete('/:id', requirePermission('job:delete'), controller.remove);

export default router;
