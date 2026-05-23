import { Router } from 'express';
import { SettingsController } from '../controllers/settingsController';
import { authenticateToken, requireHR } from '../middleware/auth';
import { body } from 'express-validator';
import { validateRequest } from '../middleware/validation';

const router = Router();
const settingsController = new SettingsController();

// Validation middleware
const validateAttendanceRules = [
  body('standardCheckInTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Standard check-in time must be in HH:MM format'),
  body('standardCheckOutTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Standard check-out time must be in HH:MM format'),
  body('lateThreshold').optional().isString().matches(/^\d+$/).withMessage('Late threshold must be a number (minutes)'),
  body('halfDayThreshold').optional().isString().matches(/^\d+(\.\d+)?$/).withMessage('Half day threshold must be a number (hours)'),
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
  body('workingDays').optional().isArray().withMessage('Working days must be an array'),
  body('workingDays.*').optional().isInt({ min: 0, max: 6 }).withMessage('Each working day must be a number between 0-6 (0=Sunday, 6=Saturday)'),
  body('requireLocationCheckIn').optional().isBoolean().withMessage('Require location check-in must be a boolean'),
  body('allowedCheckInRadius').optional().isInt({ min: 1, max: 5000 }).withMessage('Allowed check-in radius must be between 1 and 5000 meters'),
  body('officeLatitude').optional().isFloat().withMessage('Office latitude must be a valid coordinate'),
  body('officeLongitude').optional().isFloat().withMessage('Office longitude must be a valid coordinate'),
  body('autoCheckOutEnabled').optional().isBoolean().withMessage('Auto check-out enabled must be a boolean'),
  body('autoCheckOutTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Auto check-out time must be in HH:MM format'),
  validateRequest
];

/**
 * @swagger
 * tags:
 *   name: Attendance Rules
 *   description: Attendance rules management endpoints
 */

/**
 * @swagger
 * /api/attendance-rules:
 *   get:
 *     summary: Get attendance rules
 *     tags: [Attendance Rules]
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
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     companyId:
 *                       type: string
 *                     standardCheckInTime:
 *                       type: string
 *                       example: "09:00"
 *                     standardCheckOutTime:
 *                       type: string
 *                       example: "17:00"
 *                     lateThreshold:
 *                       type: string
 *                       example: "09:30"
 *                     halfDayThreshold:
 *                       type: string
 *                       example: "12:00"
 *                     workingHoursPerDay:
 *                       type: number
 *                       example: 8
 *                     breakDurationMinutes:
 *                       type: number
 *                       example: 60
 *                     gracePeriodMinutes:
 *                       type: number
 *                       example: 15
 *                     maxLateArrivalsPerMonth:
 *                       type: number
 *                       example: 3
 *                     autoMarkAbsentAfterHours:
 *                       type: number
 *                       example: 2
 *                     weekendWorking:
 *                       type: boolean
 *                       example: false
 *                     holidayWorking:
 *                       type: boolean
 *                       example: false
 *                     flexibleTimings:
 *                       type: boolean
 *                       example: false
 *                     remoteWorkAllowed:
 *                       type: boolean
 *                       example: false
 *                     overtimeThreshold:
 *                       type: number
 *                       example: 8
 *                     overtimeMultiplier:
 *                       type: number
 *                       example: 1.5
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/', authenticateToken, settingsController.getAttendanceRules);

/**
 * @swagger
 * /api/attendance-rules:
 *   put:
 *     summary: Update attendance rules
 *     tags: [Attendance Rules]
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
 *                 example: "09:00"
 *               standardCheckOutTime:
 *                 type: string
 *                 example: "17:00"
 *               lateThreshold:
 *                 type: string
 *                 example: "09:30"
 *               halfDayThreshold:
 *                 type: string
 *                 example: "12:00"
 *               workingHoursPerDay:
 *                 type: number
 *                 example: 8
 *               breakDurationMinutes:
 *                 type: number
 *                 example: 60
 *               gracePeriodMinutes:
 *                 type: number
 *                 example: 15
 *               maxLateArrivalsPerMonth:
 *                 type: number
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
 *                 example: false
 *               remoteWorkAllowed:
 *                 type: boolean
 *                 example: false
 *               overtimeThreshold:
 *                 type: number
 *                 example: 8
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
 *                   type: object
 *       400:
 *         description: Invalid input data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden - HR role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/', authenticateToken, requireHR, validateAttendanceRules, settingsController.updateAttendanceRules);

/**
 * @swagger
 * /api/attendance-rules/reset:
 *   post:
 *     summary: Reset attendance rules to default
 *     tags: [Attendance Rules]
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
 *                   type: object
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden - HR role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/reset', authenticateToken, requireHR, settingsController.resetAttendanceRules);

export default router;
