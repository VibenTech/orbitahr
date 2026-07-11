import { Router } from 'express';
import successionController from '../controllers/successionController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = successionController;

router.use(authenticateToken);

// Literal paths must be registered before the `/:id` wildcard.
router.get('/pipelines', requirePermission('succession:view'), controller.pipelines.bind(controller));
router.get('/bench', requirePermission('succession:view'), controller.bench.bind(controller));
router.get('/risk', requirePermission('succession:view'), controller.risk.bind(controller));

router.get('/', requirePermission('succession:view'), controller.list.bind(controller));
router.get('/:id', requirePermission('succession:view'), controller.getById.bind(controller));

router.post('/', requirePermission('succession:create'), controller.create.bind(controller));
router.post('/bulk', requirePermission('succession:delete'), controller.bulk.bind(controller));
router.post('/:id/duplicate', requirePermission('succession:create'), controller.duplicate.bind(controller));
router.patch('/:id', requirePermission('succession:edit'), controller.update.bind(controller));
router.put('/:id', requirePermission('succession:edit'), controller.update.bind(controller));
router.delete('/:id', requirePermission('succession:delete'), controller.remove.bind(controller));

export default router;
