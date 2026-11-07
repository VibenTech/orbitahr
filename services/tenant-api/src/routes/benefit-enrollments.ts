import { Router } from 'express';
import { BenefitEnrollmentController } from '../controllers/benefitEnrollmentController';
import { authenticateToken, requireAnyPermission, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new BenefitEnrollmentController();

router.use(authenticateToken);

// Read — row visibility is scoped (all/team/own) in the service.
router.get('/', requirePermission('benefits:view'), controller.list);

// Enroll — self-service; enrolling someone else requires team/department/all scope.
// Self-service: any benefits viewer may enrol THEMSELVES and cancel their own
// enrolment; the controller requires team+ `benefits:create`/`edit` scope to act
// for anyone else. (Gating on create/edit alone locked employees out entirely.)
router.post('/', requireAnyPermission(['benefits:create', 'benefits:view']), controller.create);

// Cancel — status: 'CANCELLED' is the only supported transition.
router.patch('/:id', requireAnyPermission(['benefits:edit', 'benefits:view']), controller.update);
router.put('/:id', requireAnyPermission(['benefits:edit', 'benefits:view']), controller.update);
router.delete('/:id', requireAnyPermission(['benefits:delete', 'benefits:view']), controller.remove);

export default router;
