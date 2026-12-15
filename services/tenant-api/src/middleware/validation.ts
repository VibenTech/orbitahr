import type { Request, Response, NextFunction } from 'express';
import { body, param, query, validationResult, type ValidationError } from 'express-validator';
import { UserRole } from '../types';
import { escapeFreeTextOptional } from '../utils/sanitizeText';

/** Minimum length when setting a password (signup, HR create-user, change-password). */
export const PASSWORD_POLICY_MIN = 8;
/** Max length applied to passwords on all auth-facing endpoints including login payloads. */
export const PASSWORD_POLICY_MAX = 128;

/** A rule without its own message says only "Invalid value"; name the field instead: `durationWeeks` → "Duration weeks isn't valid". */
function describeError(error: ValidationError): string {
  if (error.msg !== 'Invalid value' || error.type !== 'field') return String(error.msg);
  const words = (error.path.split('.').pop() ?? '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').toLowerCase();
  return words ? `${words[0]!.toUpperCase()}${words.slice(1)} isn't valid` : 'Some of the details are not valid';
}

// Validation error handler
export const handleValidationErrors = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    // Shown to people as it is, so each problem is said once and without a technical prefix.
    const errorDetails = [...new Set(errors.array().map(describeError))].join('; ');
    return res.status(400).json({
      success: false,
      message: errorDetails,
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
    .trim()
    .isLength({
      min: PASSWORD_POLICY_MIN,
      max: PASSWORD_POLICY_MAX,
    })
    .withMessage(
      `Password must be ${PASSWORD_POLICY_MIN}–${PASSWORD_POLICY_MAX} characters`,
    ),
  handleValidationErrors,
];

export const validateSignup = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .trim()
    .isLength({ min: PASSWORD_POLICY_MIN, max: PASSWORD_POLICY_MAX })
    .withMessage(`Password must be ${PASSWORD_POLICY_MIN}–${PASSWORD_POLICY_MAX} characters`),
  body('firstName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name is required and must be less than 50 characters'),
  body('lastName')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name is required and must be less than 50 characters'),
  body('companyName')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Company name is required and must be less than 100 characters'),
  body('companySize')
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Company size is required and must be less than 50 characters'),
  // Note: confirmPassword validation removed as it's handled on frontend
  handleValidationErrors,
];

export const validateRegister = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .trim()
    .isLength({ min: PASSWORD_POLICY_MIN, max: PASSWORD_POLICY_MAX })
    .withMessage(`Password must be ${PASSWORD_POLICY_MIN}–${PASSWORD_POLICY_MAX} characters`),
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
  handleValidationErrors,
];

export const validateChangePassword = [
  body('currentPassword')
    .trim()
    .isLength({ min: 1, max: PASSWORD_POLICY_MAX })
    .withMessage('Current password is required'),
  body('newPassword')
    .trim()
    .isLength({
      min: PASSWORD_POLICY_MIN,
      max: PASSWORD_POLICY_MAX,
    })
    .withMessage(
      `New password must be ${PASSWORD_POLICY_MIN}–${PASSWORD_POLICY_MAX} characters`,
    ),
  handleValidationErrors,
];

// Admin/HR setting or resetting another user's password — no currentPassword required.
export const validateSetPassword = [
  body('newPassword')
    .trim()
    .isLength({
      min: PASSWORD_POLICY_MIN,
      max: PASSWORD_POLICY_MAX,
    })
    .withMessage(
      `Password must be ${PASSWORD_POLICY_MIN}–${PASSWORD_POLICY_MAX} characters`,
    ),
  handleValidationErrors,
];

// User validation rules
export const validateCreateUser = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .trim()
    .isLength({ min: PASSWORD_POLICY_MIN, max: PASSWORD_POLICY_MAX })
    .withMessage(`Password must be ${PASSWORD_POLICY_MIN}–${PASSWORD_POLICY_MAX} characters`),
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
    .withMessage('Notes must be less than 500 characters')
    .customSanitizer(escapeFreeTextOptional),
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
    .withMessage('Reason is required and must be less than 500 characters')
    .customSanitizer(escapeFreeTextOptional),
  handleValidationErrors,
];

// Payroll validation rules
export const validateCreatePayroll = [
  body('userId')
    .notEmpty()
    .isUUID()
    .withMessage('Valid employee ID is required'),
  body('month')
    .isInt({ min: 1, max: 12 })
    .withMessage('Valid month (1-12) is required'),
  body('year')
    .isInt({ min: 2000, max: 2100 })
    .withMessage('Valid year is required'),
  body('baseSalary')
    .isFloat({ min: 0.01 })
    .withMessage('Base salary must be a positive number greater than zero'),
  body('allowances')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Allowances must be a positive number'),
  body('deductions')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Deductions must be a positive number'),
  body('currency')
    .optional()
    .isString()
    .isLength({ min: 3, max: 3 })
    .withMessage('Currency must be a 3-letter ISO code'),
  handleValidationErrors,
];

// Project validation rules
export const validateCreateProject = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Project name is required and must be less than 100 characters')
    .customSanitizer(escapeFreeTextOptional),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters')
    .customSanitizer(escapeFreeTextOptional),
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
    .withMessage('Task title is required and must be less than 100 characters')
    .customSanitizer(escapeFreeTextOptional),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters')
    .customSanitizer(escapeFreeTextOptional),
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
    .withMessage('Message content is required and must be less than 1000 characters')
    .customSanitizer(escapeFreeTextOptional),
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

// Test validation rules
export const validateCreateTest = [
  body('title')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Test title is required and must be less than 200 characters')
    .customSanitizer(escapeFreeTextOptional),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters')
    .customSanitizer(escapeFreeTextOptional),
  body('totalTime')
    .optional()
    .isInt({ min: 1, max: 1440 })
    .withMessage('Total time must be between 1 and 1440 minutes'),
  body('perQuestionTime')
    .optional()
    .isInt({ min: 1, max: 60 })
    .withMessage('Per question time must be between 1 and 60 minutes'),
  body('passingScore')
    .optional()
    .isInt({ min: 0, max: 100 })
    .withMessage('Passing score must be between 0 and 100'),
  body('instructions')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Instructions must be less than 2000 characters')
    .customSanitizer(escapeFreeTextOptional),
  handleValidationErrors,
];

export const validateCreateQuestion = [
  body('question')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Question text is required and must be less than 1000 characters')
    .customSanitizer(escapeFreeTextOptional),
  body('type')
    .isIn(['MULTIPLE_CHOICE', 'TRUE_FALSE', 'QUESTION_ANSWER', 'CODE_EDITOR'])
    .withMessage('Valid question type is required'),
  body('options')
    .optional()
    .custom((value) => {
      if (typeof value !== 'object' || value === null) {
        throw new Error('Options must be a valid object');
      }
      return true;
    }),
  body('correctAnswer')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Correct answer must be less than 500 characters')
    .customSanitizer(escapeFreeTextOptional),
  body('points')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Points must be between 1 and 100'),
  body('order')
    .isInt({ min: 1 })
    .withMessage('Question order must be a positive integer'),
  body('timeLimit')
    .optional()
    .isInt({ min: 1, max: 3600 })
    .withMessage('Time limit must be between 1 and 3600 seconds'),
  handleValidationErrors,
];

export const validateTestInvitation = [
  body('userId')
    .isUUID()
    .withMessage('Valid user ID is required'),
  body('message')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Message must be less than 500 characters')
    .customSanitizer(escapeFreeTextOptional),
  body('expiresAt')
    .optional()
    .isISO8601()
    .withMessage('Valid expiration date is required'),
  handleValidationErrors,
];

export const validateSubmitAnswer = [
  body('questionId')
    .isUUID()
    .withMessage('Valid question ID is required'),
  body('answer')
    .trim()
    .isLength({ max: 5000 })
    .withMessage('Answer must be less than 5000 characters')
    .customSanitizer(escapeFreeTextOptional),
  body('timeSpent')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Time spent must be a non-negative integer'),
  handleValidationErrors,
];
