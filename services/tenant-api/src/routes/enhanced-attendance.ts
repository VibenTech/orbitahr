import { Router } from 'express';
import { body, query, param } from 'express-validator';
import { EnhancedAttendanceController } from '../controllers/enhancedAttendanceController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const attendanceController = new EnhancedAttendanceController();

// Apply authentication to all routes
router.use(authenticateToken);

// Check in with rules validation
router.post('/check-in', [
  body('location').optional().isString().trim(),
  body('latitude').optional().isFloat(),
  body('longitude').optional().isFloat(),
  body('notes').optional().isString().trim(),
  validateRequest
], attendanceController.checkIn);

// Check out with rules validation and overtime calculation
router.post('/check-out', [
  body('location').optional().isString().trim(),
  body('latitude').optional().isFloat(),
  body('longitude').optional().isFloat(),
  body('notes').optional().isString().trim(),
  validateRequest
], attendanceController.checkOut);

// Start break
router.post('/break/start', attendanceController.startBreak);

// End break
router.post('/break/end', attendanceController.endBreak);

// Get today's attendance status
router.get('/today', attendanceController.getTodayAttendance);

// Get attendance summary with rules validation
router.get('/summary', [
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601(),
  validateRequest
], attendanceController.getAttendanceSummary);

// Get overtime calculation for payroll
router.get('/overtime-calculation', [
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601(),
  query('hourlyRate').isFloat({ min: 0 }),
  validateRequest
], attendanceController.getOvertimeCalculation);

// Get attendance records with rules validation
router.get('/records', [
  query('userId').optional().isString(),
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601(),
  query('dateFrom').optional().isISO8601(),
  query('dateTo').optional().isISO8601(),
  query('status').optional().isIn(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'SICK_LEAVE', 'VACATION']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  validateRequest
], attendanceController.getAttendanceRecords);

// Get attendance statistics
router.get('/stats', [
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601(),
  validateRequest
], requirePermission('attendance:view_all'), attendanceController.getAttendanceStats);

// Get attendance rules
router.get('/rules', attendanceController.getAttendanceRules);

// Update attendance rules (HR/Admin only)
router.put('/rules', requirePermission('attendance:manage_rules'), [
  body('standardCheckInTime').optional().isString().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('standardCheckOutTime').optional().isString().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('lateThreshold').optional().isString(),
  body('halfDayThreshold').optional().isString(),
  body('workingHoursPerDay').optional().isFloat({ min: 0, max: 24 }),
  body('breakDurationMinutes').optional().isInt({ min: 0, max: 480 }),
  body('gracePeriodMinutes').optional().isInt({ min: 0, max: 60 }),
  body('weekendWorking').optional().isBoolean(),
  body('holidayWorking').optional().isBoolean(),
  body('flexibleTimings').optional().isBoolean(),
  body('remoteWorkAllowed').optional().isBoolean(),
  body('maxLateArrivalsPerMonth').optional().isInt({ min: 0, max: 31 }),
  body('autoMarkAbsentAfterHours').optional().isFloat({ min: 0, max: 24 }),
  body('overtimeThreshold').optional().isFloat({ min: 0, max: 24 }),
  body('overtimeMultiplier').optional().isFloat({ min: 1, max: 3 }),
  body('workingDays').optional().isArray(),
  body('workingHoursStart').optional().isString().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('workingHoursEnd').optional().isString().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('requireLocationCheckIn').optional().isBoolean(),
  body('allowedCheckInRadius').optional().isFloat({ min: 0 }),
  body('officeLatitude').optional().custom((value) => value === null || !isNaN(parseFloat(value))),
  body('officeLongitude').optional().custom((value) => value === null || !isNaN(parseFloat(value))),
  body('sendLateNotifications').optional().isBoolean(),
  body('sendOvertimeNotifications').optional().isBoolean(),
  body('notificationEmail').optional().isEmail(),
  validateRequest
], attendanceController.updateAttendanceRules);

export default router;
