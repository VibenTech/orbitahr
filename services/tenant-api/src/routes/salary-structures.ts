import { Router } from 'express';
import { SalaryStructureController } from '../controllers/salaryStructureController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new SalaryStructureController();

router.use(authenticateToken);

router.get('/', requirePermission('payroll:view'), controller.list);
router.get('/:id', requirePermission('payroll:view'), controller.getById);

router.post('/', requirePermission('payroll:edit'), controller.create);
router.patch('/:id', requirePermission('payroll:edit'), controller.update);
router.put('/:id', requirePermission('payroll:edit'), controller.update);
router.put('/:id/components', requirePermission('payroll:edit'), controller.setComponents);
router.delete('/:id', requirePermission('payroll:edit'), controller.remove);

export default router;
