import { Router } from 'express';
import successionCandidateController from '../controllers/successionCandidateController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = successionCandidateController;

router.use(authenticateToken);

router.get('/', requirePermission('succession:view'), controller.list.bind(controller));
router.get('/:id', requirePermission('succession:view'), controller.getById.bind(controller));
router.post('/', requirePermission('succession:edit'), controller.create.bind(controller));
router.patch('/:id', requirePermission('succession:edit'), controller.update.bind(controller));
router.put('/:id', requirePermission('succession:edit'), controller.update.bind(controller));
router.delete('/:id', requirePermission('succession:delete'), controller.remove.bind(controller));

export default router;
