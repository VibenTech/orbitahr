import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { PayrollController } from '../controllers/payrollController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { idempotencyResponseCache } from '../middleware/idempotency';
import {
  validateCreatePayroll,
  validateRequest
} from '../middleware/validation';

const router = Router();
const payrollController = new PayrollController();

// Apply authentication to all routes
router.use(authenticateToken);

// Create payroll (requires payroll:create)
router.post('/',
  requirePermission('payroll:create'),
  idempotencyResponseCache(),
  validateCreatePayroll,
  payrollController.createPayroll.bind(payrollController)
);

// Get payrolls (requires payroll:view_own)
router.get('/',
  requirePermission('payroll:view_own'),
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100'),
  validateRequest,
  payrollController.getPayrolls.bind(payrollController)
);

// Get payroll statistics (requires payroll:view_all)
router.get('/stats',
  requirePermission('payroll:view_all'),
  payrollController.getPayrollStats.bind(payrollController)
);

// Bulk process payrolls (requires payroll:edit)
router.post('/bulk/process',
  requirePermission('payroll:edit'),
  payrollController.bulkProcessPayrolls.bind(payrollController)
);

// Bulk mark payrolls as paid (requires payroll:edit)
router.post('/bulk/pay',
  requirePermission('payroll:edit'),
  payrollController.bulkPayPayrolls.bind(payrollController)
);

// Generate payrolls for current month (requires payroll:create)
router.post('/generate',
  requirePermission('payroll:create'),
  idempotencyResponseCache(),
  payrollController.generatePayrolls.bind(payrollController)
);

// Process payrolls and send emails (requires payroll:create)
router.post('/process',
  requirePermission('payroll:create'),
  payrollController.processPayrolls.bind(payrollController)
);

// Get specific payroll by ID (requires payroll:view_own)
router.get('/:id',
  requirePermission('payroll:view_own'),
  payrollController.getPayrollById.bind(payrollController)
);

// Update payroll (requires payroll:edit)
router.put('/:id',
  requirePermission('payroll:edit'),
  param('id').isUUID().withMessage('Invalid payroll ID'),
  body('status').optional().notEmpty().withMessage('status must not be empty'),
  body('baseSalary').optional().isFloat({ min: 0.01 }).withMessage('baseSalary must be a positive number'),
  body('allowances').optional().isFloat({ min: 0 }).withMessage('allowances must be a non-negative number'),
  body('deductions').optional().isFloat({ min: 0 }).withMessage('deductions must be a non-negative number'),
  body('currency').optional().isString().isLength({ min: 3, max: 3 }).withMessage('Currency must be a 3-letter ISO code'),
  validateRequest,
  payrollController.updatePayroll.bind(payrollController)
);

// Delete payroll (requires payroll:delete)
router.delete('/:id',
  requirePermission('payroll:delete'),
  param('id').isUUID().withMessage('Invalid payroll ID'),
  validateRequest,
  payrollController.deletePayroll.bind(payrollController)
);

// Download payslip PDF (requires payroll:view_own)
router.get('/:id/payslip',
  requirePermission('payroll:view_own'),
  payrollController.downloadPayslip.bind(payrollController)
);

// Send payroll email to user (requires payroll:create)
router.post('/:id/send-email',
  requirePermission('payroll:create'),
  param('id').isUUID().withMessage('Invalid payroll ID'),
  validateRequest,
  payrollController.sendPayrollEmail.bind(payrollController)
);

export default router;
