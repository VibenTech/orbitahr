import { Router } from 'express';
import { SettingsController } from '../controllers/settingsController';
import { JobBoardSettingsController } from '../controllers/jobBoardSettingsController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { body } from 'express-validator';
import { validateRequest } from '../middleware/validation';

const router = Router();
const settingsController = new SettingsController();
const jobBoardSettingsController = new JobBoardSettingsController();



// Validation middleware
const validateAttendanceRules = [
  body('standardCheckInTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Standard check-in time must be in HH:MM format'),
  body('standardCheckOutTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Standard check-out time must be in HH:MM format'),
  body('lateThreshold').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Late threshold must be in HH:MM format'),
  body('halfDayThreshold').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Half day threshold must be in HH:MM format'),
  body('workingHoursPerDay').optional().isFloat({ min: 1, max: 24 }).withMessage('Working hours per day must be between 1 and 24'),
  body('breakDurationMinutes').optional().isInt({ min: 0, max: 480 }).withMessage('Break duration must be between 0 and 480 minutes'),
  body('gracePeriodMinutes').optional().isInt({ min: 0, max: 120 }).withMessage('Grace period must be between 0 and 120 minutes'),
  body('maxLateArrivalsPerMonth').optional().isInt({ min: 0, max: 31 }).withMessage('Max late arrivals must be between 0 and 31'),
  body('autoMarkAbsentAfterHours').optional().isFloat({ min: 0, max: 24 }).withMessage('Auto mark absent hours must be between 0 and 24'),
  body('weekendWorking').optional().isBoolean().withMessage('Weekend working must be a boolean'),
  body('holidayWorking').optional().isBoolean().withMessage('Holiday working must be a boolean'),
  body('flexibleTimings').optional().isBoolean().withMessage('Flexible timings must be a boolean'),
  body('remoteWorkAllowed').optional().isBoolean().withMessage('Remote work allowed must be a boolean'),
  body('overtimeThreshold').optional().isFloat({ min: 1, max: 24 }).withMessage('Overtime threshold must be between 1 and 24 hours'),
  body('overtimeMultiplier').optional().isFloat({ min: 1, max: 3 }).withMessage('Overtime multiplier must be between 1 and 3'),
  body('requireManagerLeaveApproval').optional().isBoolean().withMessage('Manager leave approval flag must be boolean'),
  body('requireHrLeaveApproval').optional().isBoolean().withMessage('HR leave approval flag must be boolean'),
  body('requireAdminLeaveApproval').optional().isBoolean().withMessage('Admin leave approval flag must be boolean'),
  validateRequest
];

const validateLeaveApprovalPolicy = [
  body('requireManagerLeaveApproval').isBoolean().withMessage('Manager leave approval flag must be boolean'),
  body('requireHrLeaveApproval').isBoolean().withMessage('HR leave approval flag must be boolean'),
  body('requireAdminLeaveApproval').isBoolean().withMessage('Admin leave approval flag must be boolean'),
  validateRequest,
];

const validateGeneralSettings = [
  body('name').optional().isString().trim().notEmpty().withMessage('Workspace name cannot be empty'),
  body('slug').optional().isString().trim().notEmpty().withMessage('Workspace slug cannot be empty'),
  body('timezone').optional().isString().trim().notEmpty().withMessage('Timezone cannot be empty'),
  body('locale').optional().isString().trim().notEmpty().withMessage('Locale cannot be empty'),
  body('dateFormat').optional().isString().trim().notEmpty().withMessage('Date format cannot be empty'),
  body('firstDayOfWeek').optional().isString().trim().notEmpty().withMessage('First day of week cannot be empty'),
  validateRequest,
];

const validateOrganizationSettings = [
  body('standardHours').optional().isFloat({ min: 1, max: 24 }).withMessage('Standard hours per day must be between 1 and 24'),
  body('probationMonths').optional().isInt({ min: 0, max: 36 }).withMessage('Probation months must be between 0 and 36'),
  validateRequest,
];

router.get('/general', authenticateToken, requirePermission('settings:view'), settingsController.getGeneralSettings);
router.put('/general', authenticateToken, requirePermission('settings:edit'), validateGeneralSettings, settingsController.updateGeneralSettings);

router.get('/organization', authenticateToken, requirePermission('settings:view'), settingsController.getOrganizationSettings);
router.put('/organization', authenticateToken, requirePermission('settings:edit'), validateOrganizationSettings, settingsController.updateOrganizationSettings);

router.get('/attendance-rules', authenticateToken, settingsController.getAttendanceRules);


router.put('/attendance-rules', authenticateToken, requirePermission('settings:edit'), validateAttendanceRules, settingsController.updateAttendanceRules);


router.post('/attendance-rules/reset', authenticateToken, requirePermission('settings:edit'), settingsController.resetAttendanceRules);
router.get('/leave-approval-policy', authenticateToken, settingsController.getLeaveApprovalPolicy);
router.put('/leave-approval-policy', authenticateToken, requirePermission('settings:edit'), validateLeaveApprovalPolicy, settingsController.updateLeaveApprovalPolicy);

router.get('/job-board', authenticateToken, requirePermission('settings:view'), jobBoardSettingsController.getStatus);
router.put(
  '/job-board/cors-origins',
  authenticateToken,
  requirePermission('settings:edit'),
  [body('origins').isArray().withMessage('origins must be an array'), validateRequest],
  jobBoardSettingsController.updateCorsOrigins,
);
router.post(
  '/job-board/rotate-apply-secret',
  authenticateToken,
  requirePermission('settings:edit'),
  jobBoardSettingsController.rotateApplySecret,
);

export default router;