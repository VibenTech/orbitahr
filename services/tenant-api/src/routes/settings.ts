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

// General = the active WORKSPACE (name/description/timezone). Slug is
// immutable and logo/locale/date preferences are tenant-level — they live
// on /settings/organization now.
const validateGeneralSettings = [
  body('name').optional().isString().trim().notEmpty().withMessage('Workspace name cannot be empty').isLength({ max: 100 }).withMessage('Workspace name must be 100 characters or fewer'),
  body('description').optional({ nullable: true }).custom((val) => val === null || typeof val === 'string').withMessage('Description must be string or null'),
  body('timezone').optional({ nullable: true }).custom((val) => val === null || typeof val === 'string').withMessage('Timezone must be string or null'),
  body('slug').not().exists().withMessage('Workspace slug cannot be changed'),
  validateRequest,
];

const validateOrganizationSettings = [
  body('name').optional().isString().trim().notEmpty().withMessage('Company name cannot be empty'),
  body('slug').not().exists().withMessage('Tenant slug cannot be changed'),
  body('logoUrl').optional({ nullable: true }).custom((val) => val === null || typeof val === 'string').withMessage('Logo URL must be string or null'),
  body('timezone').optional().isString().withMessage('Timezone must be a string'),
  body('locale').optional().isString().withMessage('Locale must be a string'),
  body('dateFormat').optional().isString().withMessage('Date format must be a string'),
  body('firstDayOfWeek').optional().isString().withMessage('First day of week must be a string'),
  body('legalName').optional({ nullable: true }).custom((val) => val === null || typeof val === 'string').withMessage('Legal name must be string or null'),
  body('ein').optional({ nullable: true }).custom((val) => val === null || typeof val === 'string').withMessage('EIN must be string or null'),
  body('industry').optional({ nullable: true }).custom((val) => val === null || typeof val === 'string').withMessage('Industry must be string or null'),
  body('companySize').optional({ nullable: true }).custom((val) => val === null || typeof val === 'string').withMessage('Company size must be string or null'),
  body('fiscalYearStart').optional().isString().withMessage('Fiscal year start must be a string'),
  body('holidayCalendar').optional({ nullable: true }).custom((val) => val === null || typeof val === 'string').withMessage('Holiday calendar must be string or null'),
  body('workingDays').optional().isString().withMessage('Working days must be a string'),
  body('standardHours').optional().isFloat({ min: 1, max: 24 }).withMessage('Standard hours per day must be between 1 and 24'),
  body('probationMonths').optional().isInt({ min: 0, max: 36 }).withMessage('Probation months must be between 0 and 36'),
  validateRequest,
];

router.get('/general', authenticateToken, requirePermission('settings:view'), settingsController.getGeneralSettings);
// PUT /general edits the active Workspace row — that's a workspace action,
// so it's gated by workspace:edit rather than settings:edit.
router.put('/general', authenticateToken, requirePermission('workspace:edit'), validateGeneralSettings, settingsController.updateGeneralSettings);

router.get('/organization', authenticateToken, requirePermission('settings:view'), settingsController.getOrganizationSettings);
router.put('/organization', authenticateToken, requirePermission('settings:edit'), validateOrganizationSettings, settingsController.updateOrganizationSettings);

router.get('/email-notifications', authenticateToken, requirePermission('settings:view'), settingsController.getEmailNotificationSettings);
router.put(
  '/email-notifications',
  authenticateToken,
  requirePermission('settings:edit'),
  body('preferences').isObject().withMessage('preferences must be an object'),
  validateRequest,
  settingsController.updateEmailNotificationSettings,
);
router.get('/email-delivery', authenticateToken, requirePermission('settings:view'), settingsController.getEmailDeliverySettings);
router.put(
  '/email-delivery',
  authenticateToken,
  requirePermission('settings:edit'),
  body('settings').isObject().withMessage('settings must be an object'),
  validateRequest,
  settingsController.updateEmailDeliverySettings,
);
router.post(
  '/email-delivery/test',
  authenticateToken,
  requirePermission('settings:edit'),
  body('recipient').isEmail().withMessage('Enter a valid test recipient email'),
  validateRequest,
  settingsController.testEmailDeliverySettings,
);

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
