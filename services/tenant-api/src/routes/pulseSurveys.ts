import { Router } from 'express';
import controller from '../controllers/pulseSurveysController';
import { authenticateToken, requireModuleInPlan, requirePermission } from '../middleware/auth';

const router = Router();
router.use(authenticateToken, requireModuleInPlan('team-pulse'));

// Summary statistics endpoint (must be declared before :id parameter)
router.get('/summary', requirePermission('team-pulse:view'), controller.getSummary);

// Surveys waiting for the caller's own answer. Anyone can answer, so no grant.
router.get('/mine', controller.listMine);

// Standard CRUD routes
router.get('/', requirePermission('team-pulse:view'), controller.list);
router.get('/:id', requirePermission('team-pulse:view'), controller.getById);

router.post('/', requirePermission('team-pulse:create'), controller.create);
router.post('/bulk', requirePermission('team-pulse:delete'), controller.bulk);
router.post('/:id/duplicate', requirePermission('team-pulse:create'), controller.duplicate);
router.patch('/:id', requirePermission('team-pulse:edit'), controller.update);
router.put('/:id', requirePermission('team-pulse:edit'), controller.update);
router.delete('/:id', requirePermission('team-pulse:delete'), controller.remove);

export default router;
