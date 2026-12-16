import { Router } from 'express';
import controller from '../controllers/pulseSurveyResponsesController';
import { authenticateToken, requireModuleInPlan, requirePermission } from '../middleware/auth';

const router = Router();
router.use(authenticateToken, requireModuleInPlan('team-pulse'));

// CRUD routes for responses
router.get('/', requirePermission('team-pulse:view'), controller.list);
router.get('/:id', requirePermission('team-pulse:view'), controller.getById);

router.post('/', controller.create); // Any authenticated workspace member can respond
router.patch('/:id', requirePermission('team-pulse:edit'), controller.update);
router.put('/:id', requirePermission('team-pulse:edit'), controller.update);
router.delete('/:id', requirePermission('team-pulse:delete'), controller.remove);

export default router;
