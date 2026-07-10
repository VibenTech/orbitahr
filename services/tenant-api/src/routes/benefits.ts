import { Router } from 'express';
import { BenefitController } from '../controllers/benefitController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new BenefitController();

router.use(authenticateToken);

router.get('/analytics/cost', requirePermission('benefits:view'), controller.costAnalytics);

// Plans — read open to any authenticated workspace member; write is HR/Admin.
router.get('/', requirePermission('benefits:view'), controller.listPlans);
router.get('/:id', requirePermission('benefits:view'), controller.getPlanById);
router.post('/', requirePermission('benefits:create'), controller.createPlan);
router.post('/bulk', requirePermission('benefits:delete'), controller.bulk);
router.patch('/:id', requirePermission('benefits:edit'), controller.updatePlan);
router.put('/:id', requirePermission('benefits:edit'), controller.updatePlan);
router.delete('/:id', requirePermission('benefits:delete'), controller.removePlan);

export default router;
