import { Router } from 'express';
import { PayrollComponentController } from '../controllers/payrollComponentController';
import { authenticateToken, requireAnyPermission, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new PayrollComponentController();

router.use(authenticateToken);

// Read — the pay-head catalog carries default amounts/percentages, so it is not
// open to every authenticated member. `settings:edit` is accepted alongside
// `payroll:view` because this is what populates the structure builders, which
// are settings-side.
const canReadCatalog = requireAnyPermission(['payroll:view', 'settings:edit']);
router.get('/', canReadCatalog, controller.list);
router.get('/:id', canReadCatalog, controller.getById);

// Write — HR/Admin (settings:edit — component catalog is tenant-wide config).
router.post('/', requirePermission('settings:edit'), controller.create);
router.post('/bulk', requirePermission('settings:edit'), controller.bulk);
router.patch('/:id', requirePermission('settings:edit'), controller.update);
router.put('/:id', requirePermission('settings:edit'), controller.update);
router.delete('/:id', requirePermission('settings:edit'), controller.remove);

export default router;
