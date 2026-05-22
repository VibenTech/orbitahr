import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { PayrollController } from '../controllers/payrollController';
import { authenticateToken, requireHR, requireRole } from '../middleware/auth';
import { idempotencyResponseCache } from '../middleware/idempotency';
import {
  validateCreatePayroll,
  validateRequest
} from '../middleware/validation';
import { UserRole } from '../types';

// ADMIN + HR + MANAGER — for read-only list endpoint (scope enforced in controller)
const requireHROrManager = requireRole([UserRole.ADMIN, UserRole.HR, UserRole.MANAGER]);
// Any authenticated user — for self-service endpoints (scope enforced in controller)
const requireAnyRole = requireRole([UserRole.ADMIN, UserRole.HR, UserRole.MANAGER, UserRole.EMPLOYEE]);

const router = Router();
const payrollController = new PayrollController();

// Apply authentication to all routes
router.use(authenticateToken);

// Create payroll (HR/Admin only)
router.post('/',
  requireHR,
  idempotencyResponseCache(),
  validateCreatePayroll,
  payrollController.createPayroll.bind(payrollController)
);

// Get payrolls — HR/Admin/Manager/Employee (roles scoped in controller)
router.get('/',
  requireAnyRole,
  query('page').optional().isInt({ min: 1 }).withMessage('page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('limit must be between 1 and 100'),
  validateRequest,
  payrollController.getPayrolls.bind(payrollController)
);

// Get payroll statistics (HR/Admin only)
router.get('/stats',
  requireHR,
  payrollController.getPayrollStats.bind(payrollController)
);

// Bulk process payrolls (HR/Admin only) — must be before /:id routes
router.post('/bulk/process',
  requireHR,
  payrollController.bulkProcessPayrolls.bind(payrollController)
);

// Bulk mark payrolls as paid (HR/Admin only)
router.post('/bulk/pay',
  requireHR,
  payrollController.bulkPayPayrolls.bind(payrollController)
);

// Generate payrolls for current month (HR/Admin only)
router.post('/generate',
  requireHR,
  idempotencyResponseCache(),
  payrollController.generatePayrolls.bind(payrollController)
);

// Process payrolls and send emails (HR/Admin only)
router.post('/process',
  requireHR,
  payrollController.processPayrolls.bind(payrollController)
);

// Get specific payroll by ID — HR/Admin/Manager/Employee (scoped in controller)
router.get('/:id',
  requireAnyRole,
  payrollController.getPayrollById.bind(payrollController)
);

// Update payroll (HR/Admin only)
router.put('/:id',
  requireHR,
  param('id').isUUID().withMessage('Invalid payroll ID'),
  body('status').optional().notEmpty().withMessage('status must not be empty'),
  body('baseSalary').optional().isFloat({ min: 0.01 }).withMessage('baseSalary must be a positive number'),
  body('allowances').optional().isFloat({ min: 0 }).withMessage('allowances must be a non-negative number'),
  body('deductions').optional().isFloat({ min: 0 }).withMessage('deductions must be a non-negative number'),
  body('currency').optional().isString().isLength({ min: 3, max: 3 }).withMessage('Currency must be a 3-letter ISO code'),
  validateRequest,
  payrollController.updatePayroll.bind(payrollController)
);

// Delete payroll (HR/Admin only)
router.delete('/:id',
  requireHR,
  param('id').isUUID().withMessage('Invalid payroll ID'),
  validateRequest,
  payrollController.deletePayroll.bind(payrollController)
);

// Download payslip PDF — any authenticated user (controller enforces own-only for EMPLOYEE, team-only for MANAGER)
router.get('/:id/payslip',
  requireAnyRole,
  payrollController.downloadPayslip.bind(payrollController)
);

// Send payroll email to user (HR/Admin only)
router.post('/:id/send-email',
  requireHR,
  param('id').isUUID().withMessage('Invalid payroll ID'),
  validateRequest,
  payrollController.sendPayrollEmail.bind(payrollController)
);

export default router;
