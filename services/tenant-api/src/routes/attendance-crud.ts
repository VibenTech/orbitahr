import { Router } from 'express';
import { AttendanceController } from '../controllers/attendanceController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { body, param } from 'express-validator';
import { validateRequest } from '../middleware/validation';

const router = Router();
const attendanceController = new AttendanceController();

const validateCreateAttendance = [
  body('userId').notEmpty().withMessage('userId is required'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('checkIn').optional().isISO8601().withMessage('Valid check-in time required'),
  body('checkOut').optional().isISO8601().withMessage('Valid check-out time required'),
  body('status').optional().isIn(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'SICK_LEAVE', 'VACATION']).withMessage('Invalid status'),
  validateRequest,
];



// Validation middleware
const validateAttendanceId = [
  param('id').isLength({ min: 1 }).withMessage('Valid attendance ID is required'),
  validateRequest
];

const validateUpdateAttendance = [
  body('checkIn').optional().isISO8601().withMessage('Valid check-in time is required'),
  body('checkOut').optional().custom((value) => {
    if (value === '' || value === null || value === undefined) return true;
    return new Date(value).toString() !== 'Invalid Date';
  }).withMessage('Valid check-out time is required'),
  body('status').optional().isIn(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'SICK_LEAVE', 'VACATION']).withMessage('Valid status is required'),
  body('notes').optional().isLength({ max: 500 }).withMessage('Notes must be less than 500 characters'),
  validateRequest
];


// List all attendance records (HR/Admin only)
router.get('/', authenticateToken, requirePermission('attendance:view_all'), attendanceController.getAttendance);

// Create attendance record manually (HR/Admin only)
router.post('/', authenticateToken, requirePermission('attendance:create'), validateCreateAttendance, attendanceController.createAttendance);

// HR/Admin check-in / check-out on behalf of a user
const validateUserId = [param('userId').isUUID().withMessage('userId must be a valid UUID'), validateRequest];
router.post('/users/:userId/check-in', authenticateToken, requirePermission('attendance:create'), validateUserId, attendanceController.checkInForUser);
router.post('/users/:userId/check-out', authenticateToken, requirePermission('attendance:create'), validateUserId, attendanceController.checkOutForUser);

router.get('/:id', authenticateToken, validateAttendanceId, attendanceController.getAttendanceById);


router.put('/:id', authenticateToken, requirePermission('attendance:edit'), validateAttendanceId, validateUpdateAttendance, attendanceController.updateAttendance);


router.delete('/:id', authenticateToken, requirePermission('attendance:delete'), validateAttendanceId, attendanceController.deleteAttendance);

export default router;
