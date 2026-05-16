import { Router } from 'express';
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

// Get payrolls with role-based access
router.get('/',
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

// Get specific payroll by ID
router.get('/:id',
  payrollController.getPayrollById.bind(payrollController)
);

// Update payroll (HR/Admin only)
router.put('/:id',
  requireHR,
  payrollController.updatePayroll.bind(payrollController)
);

// Delete payroll (HR/Admin only)
router.delete('/:id',
  requireHR,
  payrollController.deletePayroll.bind(payrollController)
);

// Download payslip PDF
router.get('/:id/payslip',
  payrollController.downloadPayslip.bind(payrollController)
);

// Send payroll email to user (HR/Admin only)
router.post('/:id/send-email',
  requireHR,
  payrollController.sendPayrollEmail.bind(payrollController)
);

export default router;
