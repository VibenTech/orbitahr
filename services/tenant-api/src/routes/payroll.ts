import { Router } from 'express';
import { body } from 'express-validator';
import { PayrollController } from '../controllers/payrollController';
import { authenticateToken, requireAnyPermission, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new PayrollController();

router.use(authenticateToken);

// A payroll run is money — reject a malformed period/type/date at the edge
// rather than letting `new Date(garbage)` or an unknown enum reach the DB.
const validateCreateRun = [
  body('period').isString().trim().notEmpty().withMessage('Period is required'),
  body('type').optional().isIn(['MONTHLY', 'OFF_CYCLE']).withMessage('type must be MONTHLY or OFF_CYCLE'),
  body('runDate').optional().isISO8601().withMessage('Run date must be a valid date'),
  validateRequest,
];

const validateUpdateRun = [
  body('period').optional().isString().trim().notEmpty().withMessage('Period is required'),
  body('type').optional().isIn(['MONTHLY', 'OFF_CYCLE']).withMessage('type must be MONTHLY or OFF_CYCLE'),
  body('runDate').optional().isISO8601().withMessage('Run date must be a valid date'),
  validateRequest,
];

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
router.post('/', requirePermission('payroll:create'), validateCreateRun, controller.create);
router.delete('/:id', requirePermission('payroll:delete'), controller.remove);

// Generic status-change entry point (mirrors approve/mark-paid/reopen below)
// — the module UI's row/bulk actions call this rather than the dedicated
// routes, so it carries the same approve-permission gate.
// Correcting a draft's period, type or date takes `edit`; the controller tells them apart.
router.patch('/:id', requireAnyPermission(['payroll:approve', 'payroll:edit']), validateUpdateRun, controller.update);
router.put('/:id', requireAnyPermission(['payroll:approve', 'payroll:edit']), validateUpdateRun, controller.update);

router.post('/:id/generate', requirePermission('payroll:edit'), controller.generate);
router.post('/:id/approve', requirePermission('payroll:approve'), (req, res) => controller.transition(req, res, 'APPROVED'));
router.post('/:id/mark-paid', requirePermission('payroll:approve'), (req, res) => controller.transition(req, res, 'PAID'));
router.post('/:id/reopen', requirePermission('payroll:edit'), (req, res) => controller.transition(req, res, 'DRAFT'));

export default router;
