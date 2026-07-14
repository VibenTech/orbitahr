import { Router } from 'express';
import { EmployeeCompensationController } from '../controllers/employeeCompensationController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new EmployeeCompensationController();

router.use(authenticateToken);

router.get('/', requirePermission('payroll:view'), controller.list);
router.get('/:id', requirePermission('payroll:view'), controller.getById);

router.post('/', requirePermission('payroll:edit'), controller.create);
router.patch('/:id', requirePermission('payroll:edit'), controller.update);
router.put('/:id', requirePermission('payroll:edit'), controller.update);

export default router;
