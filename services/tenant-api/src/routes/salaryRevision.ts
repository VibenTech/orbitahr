import { Router } from 'express';
import { SalaryRevisionController } from '../controllers/salaryRevisionController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new SalaryRevisionController();

router.use(authenticateToken);

router.get('/', requirePermission('payroll:view'), controller.list);
router.post('/', requirePermission('payroll:edit'), controller.create);

export default router;
