import { Router } from 'express';
import { BenefitEnrollmentController } from '../controllers/benefitEnrollmentController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new BenefitEnrollmentController();

router.use(authenticateToken);

// Read — row visibility is scoped (all/team/own) in the service.
router.get('/', requirePermission('benefits:view'), controller.list);

// Enroll — self-service; enrolling someone else requires team/department/all scope.
router.post('/', requirePermission('benefits:create'), controller.create);

// Cancel — status: 'CANCELLED' is the only supported transition.
router.patch('/:id', requirePermission('benefits:edit'), controller.update);
router.put('/:id', requirePermission('benefits:edit'), controller.update);
router.delete('/:id', requirePermission('benefits:delete'), controller.remove);

export default router;
