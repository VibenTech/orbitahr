import { Router } from 'express';
import { PayrollController } from '../controllers/payrollController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new PayrollController();

router.use(authenticateToken);

// Read — the list itself is workspace-wide (a PayrollRun is a company-level
// batch, not an individual record), but per-employee items are narrowed to the
// caller's row scope inside the controller. See applyRowScope().
router.get('/', requirePermission('payroll:view'), controller.list);

// Payslips. Declared before '/:id' so "items" is never swallowed as a run id.
// Row-scoped in loadScopedPayslip(): an employee holding payroll:view at 'own'
// can pull their own slip and nobody else's.
router.get('/items/:itemId/payslip', requirePermission('payroll:view'), controller.getPayslip);
router.get('/items/:itemId/payslip.pdf', requirePermission('payroll:view'), controller.getPayslipPdf);

router.get('/:id/export', requirePermission('payroll:export'), controller.exportRun);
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
