import type { Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import { UserRole } from '../types';

// Validation error handler
export const handleValidationErrors = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array(),
    });
  }
  next();
};

// Alias for handleValidationErrors
export const validateRequest = handleValidationErrors;

// Auth validation rules
export const validateLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  handleValidationErrors,
];

export const validateRegister = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  body('firstName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name is required and must be less than 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name is required and must be less than 50 characters'),
  body('role')
    .isIn(Object.values(UserRole))
    .withMessage('Valid role is required'),
  body('companyId')
    .isUUID()
    .withMessage('Valid company ID is required'),
  handleValidationErrors,
];

// User validation rules
export const validateCreateUser = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  body('firstName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name is required and must be less than 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name is required and must be less than 50 characters'),
  body('role')
    .isIn(Object.values(UserRole))
    .withMessage('Valid role is required'),
  body('departmentId')
    .optional()
    .isUUID()
    .withMessage('Valid department ID is required'),
  body('managerId')
    .optional()
    .isUUID()
    .withMessage('Valid manager ID is required'),
  body('position')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Position must be less than 100 characters'),
  body('salary')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Salary must be a positive number'),
  body('phone')
    .optional()
    .isMobilePhone('any')
    .withMessage('Valid phone number is required'),
  body('dateOfBirth')
    .optional()
    .isISO8601()
    .withMessage('Valid date of birth is required'),
  handleValidationErrors,
];

export const validateUpdateUser = [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name must be less than 50 characters'),
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name must be less than 50 characters'),
  body('role')
    .optional()
    .isIn(Object.values(UserRole))
    .withMessage('Valid role is required'),
  body('departmentId')
    .optional()
    .isUUID()
    .withMessage('Valid department ID is required'),
  body('managerId')
    .optional()
    .isUUID()
    .withMessage('Valid manager ID is required'),
  body('position')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Position must be less than 100 characters'),
  body('salary')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Salary must be a positive number'),
  body('phone')
    .optional()
    .isMobilePhone('any')
    .withMessage('Valid phone number is required'),
  body('dateOfBirth')
    .optional()
    .isISO8601()
    .withMessage('Valid date of birth is required'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean'),
  handleValidationErrors,
];

// Attendance validation rules
export const validateCreateAttendance = [
  body('date')
    .isISO8601()
    .withMessage('Valid date is required'),
  body('checkIn')
    .optional()
    .isISO8601()
    .withMessage('Valid check-in time is required'),
  body('checkOut')
    .optional()
    .isISO8601()
    .withMessage('Valid check-out time is required'),
  body('status')
    .isIn(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'SICK_LEAVE', 'VACATION'])
    .withMessage('Valid attendance status is required'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes must be less than 500 characters'),
  handleValidationErrors,
];

// Leave request validation rules
export const validateCreateLeaveRequest = [
  body('startDate')
    .isISO8601()
    .withMessage('Valid start date is required'),
  body('endDate')
    .isISO8601()
    .withMessage('Valid end date is required'),
  body('type')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Leave type is required and must be less than 50 characters'),
  body('reason')
    .trim()
    .isLength({ min: 1, max: 500 })
    .withMessage('Reason is required and must be less than 500 characters'),
  handleValidationErrors,
];

// Payroll validation rules
export const validateCreatePayroll = [
  body('month')
    .isInt({ min: 1, max: 12 })
    .withMessage('Valid month (1-12) is required'),
  body('year')
    .isInt({ min: 2020, max: 2030 })
    .withMessage('Valid year is required'),
  body('baseSalary')
    .isFloat({ min: 0 })
    .withMessage('Base salary must be a positive number'),
  body('allowances')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Allowances must be a positive number'),
  body('deductions')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Deductions must be a positive number'),
  handleValidationErrors,
];

// Project validation rules
export const validateCreateProject = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Project name is required and must be less than 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters'),
  body('startDate')
    .optional()
    .isISO8601()
    .withMessage('Valid start date is required'),
  body('endDate')
    .optional()
    .isISO8601()
    .withMessage('Valid end date is required'),
  body('budget')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Budget must be a positive number'),
  body('departmentId')
    .optional()
    .isUUID()
    .withMessage('Valid department ID is required'),
  handleValidationErrors,
];

// Task validation rules
export const validateCreateTask = [
  body('title')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Task title is required and must be less than 100 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters'),
  body('priority')
    .isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT'])
    .withMessage('Valid priority is required'),
  body('dueDate')
    .optional()
    .isISO8601()
    .withMessage('Valid due date is required'),
  body('projectId')
    .isUUID()
    .withMessage('Valid project ID is required'),
  body('assignedUserIds')
    .optional()
    .isArray()
    .withMessage('Assigned user IDs must be an array'),
  body('assignedUserIds.*')
    .optional()
    .isUUID()
    .withMessage('Each assigned user ID must be valid'),
  handleValidationErrors,
];

// Message validation rules
export const validateCreateMessage = [
  body('content')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message content is required and must be less than 1000 characters'),
  body('receiverId')
    .optional()
    .isUUID()
    .withMessage('Valid receiver ID is required'),
  body('groupId')
    .optional()
    .isUUID()
    .withMessage('Valid group ID is required'),
  handleValidationErrors,
];

// Common validation rules
export const validateId = [
  param('id')
    .isUUID()
    .withMessage('Valid ID is required'),
  handleValidationErrors,
];

export const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  handleValidationErrors,
];
