import { Router } from 'express';
import { AttendanceController } from '../controllers/attendanceController';
import { authenticateToken, requireHR } from '../middleware/auth';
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

/**
 * @swagger
 * tags:
 *   name: Attendance CRUD
 *   description: Basic attendance CRUD operations (Admin/HR only)
 */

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

/**
 * @swagger
 * /api/attendance/{id}:
 *   get:
 *     summary: Get attendance record by ID
 *     tags: [Attendance CRUD]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Attendance ID
 *     responses:
 *       200:
 *         description: Attendance record retrieved successfully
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
 *                   example: Attendance retrieved successfully
 *                 data:
 *                   $ref: '#/components/schemas/Attendance'
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Attendance record not found
 */
// List all attendance records (HR/Admin only)
router.get('/', authenticateToken, requireHR, attendanceController.getAttendance);

// Create attendance record manually (HR/Admin only)
router.post('/', authenticateToken, requireHR, validateCreateAttendance, attendanceController.createAttendance);

// HR/Admin check-in / check-out on behalf of a user
const validateUserId = [param('userId').isUUID().withMessage('userId must be a valid UUID'), validateRequest];
router.post('/users/:userId/check-in', authenticateToken, requireHR, validateUserId, attendanceController.checkInForUser);
router.post('/users/:userId/check-out', authenticateToken, requireHR, validateUserId, attendanceController.checkOutForUser);

router.get('/:id', authenticateToken, validateAttendanceId, attendanceController.getAttendanceById);

/**
 * @swagger
 * /api/attendance/{id}:
 *   put:
 *     summary: Update attendance record
 *     tags: [Attendance CRUD]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Attendance ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               checkIn:
 *                 type: string
 *                 format: date-time
 *                 example: 2024-01-15T09:00:00Z
 *               checkOut:
 *                 type: string
 *                 format: date-time
 *                 example: 2024-01-15T17:00:00Z
 *               status:
 *                 type: string
 *                 enum: [PRESENT, ABSENT, LATE, HALF_DAY, SICK_LEAVE, VACATION]
 *                 example: PRESENT
 *               notes:
 *                 type: string
 *                 example: Updated notes
 *     responses:
 *       200:
 *         description: Attendance updated successfully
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
 *                   example: Attendance updated successfully
 *                 data:
 *                   $ref: '#/components/schemas/Attendance'
 *       400:
 *         description: Invalid input data
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - HR role required
 *       404:
 *         description: Attendance record not found
 */
router.put('/:id', authenticateToken, requireHR, validateAttendanceId, validateUpdateAttendance, attendanceController.updateAttendance);

/**
 * @swagger
 * /api/attendance/{id}:
 *   delete:
 *     summary: Delete attendance record
 *     tags: [Attendance CRUD]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Attendance ID
 *     responses:
 *       200:
 *         description: Attendance deleted successfully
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
 *                   example: Attendance deleted successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - HR role required
 *       404:
 *         description: Attendance record not found
 */
router.delete('/:id', authenticateToken, requireHR, validateAttendanceId, attendanceController.deleteAttendance);

export default router;
