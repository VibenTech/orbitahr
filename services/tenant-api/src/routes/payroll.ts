import { Router } from 'express';
import { PayrollController } from '../controllers/payrollController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new PayrollController();

router.use(authenticateToken);

// Read — row visibility (own payslip vs all) is enforced per-item by the
// caller's role; the list itself is workspace-wide since a PayrollRun is a
// company-level batch, not an individual record.
router.get('/', requirePermission('payroll:view'), controller.list);
router.get('/:id', requirePermission('payroll:view'), controller.getById);

// Write — HR/Admin only.
router.post('/', requirePermission('payroll:create'), controller.create);
router.delete('/:id', requirePermission('payroll:delete'), controller.remove);

// Generic status-change entry point (mirrors approve/mark-paid/reopen below)
// — the module UI's row/bulk actions call this rather than the dedicated
// routes, so it carries the same approve-permission gate.
router.patch('/:id', requirePermission('payroll:approve'), controller.update);
router.put('/:id', requirePermission('payroll:approve'), controller.update);

router.post('/:id/generate', requirePermission('payroll:edit'), controller.generate);
router.post('/:id/approve', requirePermission('payroll:approve'), (req, res) => controller.transition(req, res, 'APPROVED'));
router.post('/:id/mark-paid', requirePermission('payroll:approve'), (req, res) => controller.transition(req, res, 'PAID'));
router.post('/:id/reopen', requirePermission('payroll:edit'), (req, res) => controller.transition(req, res, 'DRAFT'));

export default router;
