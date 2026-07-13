import { Router } from 'express';
import { EmployeeController } from '../controllers/employeeController';
import { authenticateToken, requirePermission, requireAnyPermission } from '../middleware/auth';
import { validateSetPassword } from '../middleware/validation';

const router = Router();
const controller = new EmployeeController();

router.use(authenticateToken);

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/', requireAnyPermission(['employee:view', 'org-chart:view']), controller.list);
router.get('/:id', requireAnyPermission(['employee:view', 'org-chart:view']), controller.getById);

// Write
router.post('/', requirePermission('employee:create'), controller.create);
router.post('/import', requirePermission('employee:create'), controller.import);
router.post('/bulk', requirePermission('employee:delete'), controller.bulk);
router.post('/:id/duplicate', requirePermission('employee:create'), controller.duplicate);
router.post('/:id/set-password', requirePermission('employee:edit'), validateSetPassword, controller.setPassword);
router.patch('/:id', requirePermission('employee:edit'), controller.update);
router.put('/:id', requirePermission('employee:edit'), controller.update);
router.delete('/:id', requirePermission('employee:delete'), controller.remove);

export default router;
