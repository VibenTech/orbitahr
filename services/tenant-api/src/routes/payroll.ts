import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { PayrollController } from '../controllers/payrollController';
import { authenticateToken, requireHR } from '../middleware/auth';
import {
  validateCreatePayroll,
  validateRequest
} from '../middleware/validation';

const router = Router();
const payrollController = new PayrollController();

// Apply authentication to all routes
router.use(authenticateToken);

// Create payroll (HR/Admin only)
router.post('/',
  requireHR,
  validateCreatePayroll,
  payrollController.createPayroll.bind(payrollController)
);

// Get payrolls — HR/Admin only
router.get('/',
  requireHR,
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
  payrollController.generatePayrolls.bind(payrollController)
);

// Process payrolls and send emails (HR/Admin only)
router.post('/process',
  requireHR,
  payrollController.processPayrolls.bind(payrollController)
);

// Get specific payroll by ID — HR/Admin only
router.get('/:id',
  requireHR,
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

// Download payslip PDF — HR/Admin can download any; Employee can only download their own (enforced in controller)
router.get('/:id/payslip',
  requireHR,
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
