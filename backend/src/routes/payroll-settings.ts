import { Router } from 'express';
import { PayrollSettingsController } from '../controllers/payrollSettingsController';
import { authenticateToken } from '../middleware/auth';
import { body } from 'express-validator';
import { handleValidationErrors } from '../middleware/validation';

const router = Router();
const payrollSettingsController = new PayrollSettingsController();

// Apply authentication to all routes
router.use(authenticateToken);

// Validation rules for payroll settings
const validatePayrollSettings = [
  body('payrollCycle')
    .optional()
    .isIn(['monthly', 'bi-weekly', 'weekly'])
    .withMessage('Payroll cycle must be monthly, bi-weekly, or weekly'),
  body('payrollDay')
    .optional()
    .custom((value) => {
      if (value === null || value === undefined) {
        return true; // Allow null/undefined values
      }
      const num = parseInt(value);
      if (isNaN(num) || num < 1 || num > 31) {
        throw new Error('Payroll day must be between 1 and 31');
      }
      return true;
    }),
  body('payrollDayOfWeek')
    .optional()
    .custom((value) => {
      if (value === null || value === undefined) {
        return true; // Allow null/undefined values
      }
      const num = parseInt(value);
      if (isNaN(num) || num < 0 || num > 6) {
        throw new Error('Payroll day of week must be between 0 (Sunday) and 6 (Saturday)');
      }
      return true;
    }),
  body('specificPayrollDay')
    .optional()
    .custom((value) => {
      if (value === null || value === undefined) {
        return true; // Allow null/undefined values
      }
      const num = parseInt(value);
      if (isNaN(num) || num < 1 || num > 31) {
        throw new Error('Specific payroll day must be between 1 and 31');
      }
      return true;
    }),
  body('autoGeneratePayrolls')
    .optional()
    .isBoolean()
    .withMessage('Auto generate payrolls must be a boolean'),
  body('notificationEnabled')
    .optional()
    .isBoolean()
    .withMessage('Notification enabled must be a boolean'),
  body('notificationRoles')
    .optional()
    .isArray()
    .withMessage('Notification roles must be an array'),
  body('notificationRoles.*')
    .optional()
    .isIn(['ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'])
    .withMessage('Invalid notification role'),
  body('emailTemplate')
    .optional()
    .isString()
    .isLength({ max: 2000 })
    .withMessage('Email template must be a string with max 2000 characters'),
  body('defaultAllowances')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Default allowances must be a positive number'),
  body('defaultDeductions')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Default deductions must be a positive number'),
  body('taxRate')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Tax rate must be between 0 and 100'),
  body('socialSecurityRate')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Social security rate must be between 0 and 100'),
  body('medicareRate')
    .optional()
    .isFloat({ min: 0, max: 100 })
    .withMessage('Medicare rate must be between 0 and 100'),
  body('currency')
    .optional()
    .isString()
    .isLength({ min: 3, max: 3 })
    .withMessage('Currency must be a 3-character string'),
  handleValidationErrors
];

// Get payroll settings
router.get('/', 
  payrollSettingsController.getPayrollSettings.bind(payrollSettingsController)
);

// Update payroll settings
router.put('/', 
  validatePayrollSettings,
  payrollSettingsController.updatePayrollSettings.bind(payrollSettingsController)
);

// Get next payroll date
router.get('/next-payroll-date', 
  payrollSettingsController.getNextPayrollDate.bind(payrollSettingsController)
);

// Check if payrolls should be generated
router.get('/check-generation', 
  payrollSettingsController.checkPayrollGeneration.bind(payrollSettingsController)
);

export default router;
