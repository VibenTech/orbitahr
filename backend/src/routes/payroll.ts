import { Router } from 'express';
import { PayrollController } from '../controllers/payrollController';
import { authenticateToken } from '../middleware/auth';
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
  validateCreatePayroll,
  payrollController.createPayroll.bind(payrollController)
);

// Get payrolls with role-based access
router.get('/', 
  payrollController.getPayrolls.bind(payrollController)
);

// Get payroll statistics (HR/Admin only)
router.get('/stats', 
  payrollController.getPayrollStats.bind(payrollController)
);

// Get specific payroll by ID
router.get('/:id', 
  payrollController.getPayrollById.bind(payrollController)
);

// Update payroll (HR/Admin only)
router.put('/:id', 
  payrollController.updatePayroll.bind(payrollController)
);

// Delete payroll (HR/Admin only)
router.delete('/:id', 
  payrollController.deletePayroll.bind(payrollController)
);

// Bulk process payrolls (HR/Admin only)
router.post('/bulk/process', 
  payrollController.bulkProcessPayrolls.bind(payrollController)
);

// Bulk mark payrolls as paid (HR/Admin only)
router.post('/bulk/pay', 
  payrollController.bulkPayPayrolls.bind(payrollController)
);

// Send payroll email to user (HR/Admin only)
router.post('/:id/send-email', 
  payrollController.sendPayrollEmail.bind(payrollController)
);

// Generate payrolls for current month (HR/Admin only)
router.post('/generate', 
  payrollController.generatePayrolls.bind(payrollController)
);

// Process payrolls and send emails (HR/Admin only)
router.post('/process', 
  payrollController.processPayrolls.bind(payrollController)
);

export default router;
