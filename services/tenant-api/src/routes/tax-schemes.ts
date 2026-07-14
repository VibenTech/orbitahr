import { Router } from 'express';
import { TaxSchemeController } from '../controllers/taxSchemeController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new TaxSchemeController();

router.use(authenticateToken);

router.get('/', requirePermission('payroll:view'), controller.list);
router.get('/:id', requirePermission('payroll:view'), controller.getById);

router.post('/', requirePermission('payroll:edit'), controller.create);
router.patch('/:id', requirePermission('payroll:edit'), controller.update);
router.put('/:id', requirePermission('payroll:edit'), controller.update);
router.put('/:id/brackets', requirePermission('payroll:edit'), controller.setBrackets);
router.delete('/:id', requirePermission('payroll:edit'), controller.remove);

export default router;
