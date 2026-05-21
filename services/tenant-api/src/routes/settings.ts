import { Router } from 'express';
import { SettingsController } from '../controllers/settingsController';
import { JobBoardSettingsController } from '../controllers/jobBoardSettingsController';
import { authenticateToken, requireHR } from '../middleware/auth';
import { body } from 'express-validator';
import { validateRequest } from '../middleware/validation';

const router = Router();
const settingsController = new SettingsController();
const jobBoardSettingsController = new JobBoardSettingsController();

/**
 * @swagger
 * tags:
 *   name: Settings
 *   description: Settings management endpoints for attendance rules
 */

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

/**
 * @swagger
 * /api/settings/attendance-rules:
 *   get:
 *     summary: Get attendance rules
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Attendance rules retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Attendance rules retrieved successfully
 *                 data:
 *                   $ref: '#/components/schemas/AttendanceRules'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.get('/attendance-rules', authenticateToken, settingsController.getAttendanceRules);

/**
 * @swagger
 * /api/settings/attendance-rules:
 *   put:
 *     summary: Update attendance rules
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               standardCheckInTime:
 *                 type: string
 *                 format: time
 *                 example: "09:00"
 *               standardCheckOutTime:
 *                 type: string
 *                 format: time
 *                 example: "18:00"
 *               lateThreshold:
 *                 type: string
 *                 format: time
 *                 example: "00:15"
 *               halfDayThreshold:
 *                 type: string
 *                 format: time
 *                 example: "04:00"
 *               workingHoursPerDay:
 *                 type: number
 *                 example: 8
 *               breakDurationMinutes:
 *                 type: integer
 *                 example: 60
 *               gracePeriodMinutes:
 *                 type: integer
 *                 example: 15
 *               maxLateArrivalsPerMonth:
 *                 type: integer
 *                 example: 3
 *               autoMarkAbsentAfterHours:
 *                 type: number
 *                 example: 2
 *               weekendWorking:
 *                 type: boolean
 *                 example: false
 *               holidayWorking:
 *                 type: boolean
 *                 example: false
 *               flexibleTimings:
 *                 type: boolean
 *                 example: true
 *               remoteWorkAllowed:
 *                 type: boolean
 *                 example: true
 *               overtimeThreshold:
 *                 type: number
 *                 example: 8.5
 *               overtimeMultiplier:
 *                 type: number
 *                 example: 1.5
 *     responses:
 *       200:
 *         description: Attendance rules updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Attendance rules updated successfully
 *                 data:
 *                   $ref: '#/components/schemas/AttendanceRules'
 *       400:
 *         $ref: '#/components/responses/BadRequestError'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       403:
 *         $ref: '#/components/responses/ForbiddenError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.put('/attendance-rules', authenticateToken, requireHR, validateAttendanceRules, settingsController.updateAttendanceRules);

/**
 * @swagger
 * /api/settings/attendance-rules/reset:
 *   post:
 *     summary: Reset attendance rules to default
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Attendance rules reset successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Attendance rules reset to default successfully
 *                 data:
 *                   $ref: '#/components/schemas/AttendanceRules'
 *       401:
 *         $ref: '#/components/responses/UnauthorizedError'
 *       403:
 *         $ref: '#/components/responses/ForbiddenError'
 *       500:
 *         $ref: '#/components/responses/InternalServerError'
 */
router.post('/attendance-rules/reset', authenticateToken, requireHR, settingsController.resetAttendanceRules);
router.get('/leave-approval-policy', authenticateToken, settingsController.getLeaveApprovalPolicy);
router.put('/leave-approval-policy', authenticateToken, requireHR, validateLeaveApprovalPolicy, settingsController.updateLeaveApprovalPolicy);

router.get('/job-board', authenticateToken, requireHR, jobBoardSettingsController.getStatus);
router.put(
  '/job-board/cors-origins',
  authenticateToken,
  requireHR,
  [body('origins').isArray().withMessage('origins must be an array'), validateRequest],
  jobBoardSettingsController.updateCorsOrigins,
);
router.post(
  '/job-board/rotate-apply-secret',
  authenticateToken,
  requireHR,
  jobBoardSettingsController.rotateApplySecret,
);

export default router;