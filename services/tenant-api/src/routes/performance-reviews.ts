import { Router } from 'express';
import performanceReviewController from '../controllers/performanceReviewController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = performanceReviewController;

router.use(authenticateToken);

router.get('/', requirePermission('performance:view'), controller.list.bind(controller));
router.get('/stats', requirePermission('performance:view'), controller.stats.bind(controller));
router.get('/export', requirePermission('performance:export'), controller.exportCsv.bind(controller));
router.get('/:id', requirePermission('performance:view'), controller.getById.bind(controller));

router.post('/', requirePermission('performance:create'), controller.create.bind(controller));
router.post('/bulk', requirePermission('performance:delete'), controller.bulk.bind(controller));
router.post('/:id/duplicate', requirePermission('performance:create'), controller.duplicate.bind(controller));
router.patch('/:id', requirePermission('performance:edit'), controller.update.bind(controller));
router.put('/:id', requirePermission('performance:edit'), controller.update.bind(controller));
router.delete('/:id', requirePermission('performance:delete'), controller.remove.bind(controller));

export default router;
