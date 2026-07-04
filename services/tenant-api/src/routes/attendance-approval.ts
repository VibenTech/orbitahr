import { Router } from 'express';
import { AttendanceApprovalController } from '../controllers/attendanceApprovalController';
import { authenticateToken, requireAnyPermission } from '../middleware/auth';
import { body, param } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { escapeFreeTextOptional } from '../utils/sanitizeText';

const router = Router();
const approvalController = new AttendanceApprovalController();

// Apply authentication to all routes
router.use(authenticateToken);

// Get pending approvals — HR / Admin / Manager (scoped in service)
router.get('/pending', requireAnyPermission(['attendance:view_team', 'attendance:view_all']), approvalController.getPendingApprovals);

// Get approval statistics — HR / Admin / Manager (scoped in service)
router.get('/stats', requireAnyPermission(['attendance:view_team', 'attendance:view_all']), approvalController.getApprovalStats);

// Get attendances by approval status
router.get('/status/:status',
  requireAnyPermission(['attendance:view_team', 'attendance:view_all']),
  param('status').isIn(['PENDING', 'APPROVED', 'REJECTED']).withMessage('Invalid approval status'),
  validateRequest,
  approvalController.getAttendancesByStatus
);

// Approve single attendance
router.post('/:attendanceId/approve',
  param('attendanceId').isString().notEmpty().withMessage('Attendance ID is required'),
  body('notes').optional().isString().withMessage('Notes must be a string').customSanitizer(escapeFreeTextOptional),
  validateRequest,
  approvalController.approveAttendance
);

// Reject single attendance
router.post('/:attendanceId/reject',
  param('attendanceId').isString().notEmpty().withMessage('Attendance ID is required'),
  body('notes').optional().isString().withMessage('Notes must be a string').customSanitizer(escapeFreeTextOptional),
  validateRequest,
  approvalController.rejectAttendance
);

// Bulk approve
router.post('/bulk/approve',
  body('attendanceIds').isArray({ min: 1 }).withMessage('Attendance IDs array is required'),
  body('attendanceIds.*').isString().withMessage('Each attendance ID must be a string'),
  body('notes').optional().isString().withMessage('Notes must be a string').customSanitizer(escapeFreeTextOptional),
  validateRequest,
  approvalController.bulkApprove
);

// Bulk reject
router.post('/bulk/reject',
  body('attendanceIds').isArray({ min: 1 }).withMessage('Attendance IDs array is required'),
  body('attendanceIds.*').isString().withMessage('Each attendance ID must be a string'),
  body('notes').optional().isString().withMessage('Notes must be a string').customSanitizer(escapeFreeTextOptional),
  validateRequest,
  approvalController.bulkReject
);

export default router;
