import { Router } from 'express';
import { LeaveController } from '../controllers/leaveController';
import { authenticateToken, requireHR, requireAdmin, requireSelfOrManagerAccess } from '../middleware/auth';
import { body, param, query } from 'express-validator';
import { idempotencyResponseCache } from '../middleware/idempotency';
import { validateRequest } from '../middleware/validation';
import { escapeFreeTextOptional } from '../utils/sanitizeText';

function afterOrEqualStartDate(endDate: string, { req }: { req: any }): boolean {
  const start = req.body?.startDate;
  if (!start) return true; // startDate is validated separately
  return new Date(endDate) >= new Date(start);
}

const router = Router();
const leaveController = new LeaveController();

/**
 * @swagger
 * tags:
 *   name: Leave Management
 *   description: Leave request and public holiday management endpoints
 */

// Validation middleware
const validateCreateLeaveRequest = [
  body('userId').optional().isUUID().withMessage('userId must be a valid UUID'),
  body('startDate').isISO8601().withMessage('startDate must be a valid ISO 8601 date'),
  body('endDate').isISO8601().withMessage('endDate must be a valid ISO 8601 date')
    .custom(afterOrEqualStartDate).withMessage('endDate must not be before startDate'),
  body('leaveTypeId').optional().isUUID().withMessage('leaveTypeId must be a valid UUID'),
  body('type').optional().isString().notEmpty().withMessage('type must not be empty'),
  body('leaveType').optional().isString().notEmpty().withMessage('leaveType must not be empty'),
  body('reason').trim().notEmpty().isLength({ min: 1, max: 500 }).withMessage('reason is required and must not exceed 500 characters').customSanitizer(escapeFreeTextOptional),
  body('isHalfDay').optional().isBoolean().withMessage('isHalfDay must be a boolean'),
  body('halfDayType').optional().isIn(['first_half', 'second_half']).withMessage('halfDayType must be first_half or second_half'),
  body('unit').optional().isIn(['DAY', 'HOUR']).withMessage('unit must be DAY or HOUR'),
  body('dayPortion').optional().isFloat({ min: 0.25, max: 1 }).withMessage('dayPortion must be between 0.25 and 1'),
  body('hours').optional().isFloat({ min: 0.25, max: 24 }).withMessage('hours must be between 0.25 and 24'),
  body('attachmentUrl').optional({ nullable: true }).isString().isLength({ max: 1000 }).withMessage('attachmentUrl too long'),
  body('attachmentName').optional({ nullable: true }).isString().isLength({ max: 255 }).withMessage('attachmentName too long').customSanitizer(escapeFreeTextOptional),
  validateRequest
];

const validateUpdateLeaveRequest = [
  body('startDate').optional().isISO8601().withMessage('startDate must be a valid ISO 8601 date'),
  body('endDate').optional().isISO8601().withMessage('endDate must be a valid ISO 8601 date')
    .custom((endDate, meta) => !endDate || afterOrEqualStartDate(endDate, meta)).withMessage('endDate must not be before startDate'),
  body('type').optional().isIn(['SICK_LEAVE', 'CASUAL_LEAVE', 'ANNUAL_LEAVE', 'EMERGENCY_LEAVE', 'MATERNITY_LEAVE', 'PATERNITY_LEAVE', 'COMPENSATORY_LEAVE']).withMessage('type must be a valid leave type'),
  body('reason').optional().trim().isLength({ min: 1, max: 500 }).withMessage('reason must not exceed 500 characters').customSanitizer(escapeFreeTextOptional),
  body('isHalfDay').optional().isBoolean().withMessage('isHalfDay must be a boolean'),
  body('halfDayType').optional().isIn(['first_half', 'second_half']).withMessage('halfDayType must be first_half or second_half'),
  body('unit').optional().isIn(['DAY', 'HOUR']).withMessage('unit must be DAY or HOUR'),
  body('dayPortion').optional().isFloat({ min: 0.25, max: 1 }).withMessage('dayPortion must be between 0.25 and 1'),
  body('hours').optional().isFloat({ min: 0.25, max: 24 }).withMessage('hours must be between 0.25 and 24'),
  body('attachmentUrl').optional({ nullable: true }).isString().isLength({ max: 1000 }).withMessage('attachmentUrl too long'),
  body('attachmentName').optional({ nullable: true }).isString().isLength({ max: 255 }).withMessage('attachmentName too long').customSanitizer(escapeFreeTextOptional),
  validateRequest
];

const validateLeaveRequestId = [
  param('id').isUUID().withMessage('Leave request ID must be a valid UUID'),
  validateRequest
];

const validateApprovalData = [
  body('comments').optional().trim().isLength({ max: 500 }).withMessage('Comments must be less than 500 characters').customSanitizer(escapeFreeTextOptional),
  validateRequest
];

const validateRejectionData = [
  body('rejectionReason').trim().notEmpty().isLength({ min: 1, max: 500 }).withMessage('Rejection reason is required and must be less than 500 characters').customSanitizer(escapeFreeTextOptional),
  validateRequest
];

const validateCreateHoliday = [
  body('name').trim().notEmpty().isLength({ min: 1, max: 100 }).withMessage('name is required and must not exceed 100 characters').customSanitizer(escapeFreeTextOptional),
  // Accept either a single `date` or a `startDate`/`endDate` range (multi-day holidays).
  body('date').optional().isISO8601().withMessage('date must be a valid ISO 8601 date'),
  body('startDate').optional().isISO8601().withMessage('startDate must be a valid ISO 8601 date'),
  body('endDate').optional().isISO8601().withMessage('endDate must be a valid ISO 8601 date'),
  body().custom((value) => {
    if (!value?.date && !value?.startDate) {
      throw new Error('Either date or startDate is required');
    }
    return true;
  }),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('description must not exceed 500 characters').customSanitizer(escapeFreeTextOptional),
  body('isRecurring').optional().isBoolean().withMessage('isRecurring must be a boolean'),
  validateRequest
];

const validateUpdateHoliday = [
  body('name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('name must not exceed 100 characters').customSanitizer(escapeFreeTextOptional),
  body('date').optional().isISO8601().withMessage('date must be a valid ISO 8601 date'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('description must not exceed 500 characters').customSanitizer(escapeFreeTextOptional),
  body('isRecurring').optional().isBoolean().withMessage('isRecurring must be a boolean'),
  validateRequest
];

const validateHolidayId = [
  param('id').isUUID().withMessage('Holiday ID must be a valid UUID'),
  validateRequest
];

/**
 * @swagger
 * /api/leave/requests:
 *   post:
 *     summary: Create a new leave request
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [startDate, endDate, type, reason]
 *             properties:
 *               userId:
 *                 type: string
 *                 description: User ID (optional, defaults to current user)
 *               startDate:
 *                 type: string
 *                 format: date
 *                 example: 2024-01-15
 *               endDate:
 *                 type: string
 *                 format: date
 *                 example: 2024-01-17
 *               type:
 *                 type: string
 *                 enum: [SICK_LEAVE, CASUAL_LEAVE, ANNUAL_LEAVE, EMERGENCY_LEAVE, MATERNITY_LEAVE, PATERNITY_LEAVE, COMPENSATORY_LEAVE]
 *                 example: ANNUAL_LEAVE
 *               reason:
 *                 type: string
 *                 example: Family vacation
 *               isHalfDay:
 *                 type: boolean
 *                 example: false
 *               halfDayType:
 *                 type: string
 *                 enum: [first_half, second_half]
 *                 example: first_half
 *     responses:
 *       201:
 *         description: Leave request created successfully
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
 *                   example: Leave request created successfully
 *                 data:
 *                   $ref: '#/components/schemas/LeaveRequest'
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
 */
router.post('/requests', authenticateToken, idempotencyResponseCache(), validateCreateLeaveRequest, leaveController.createLeaveRequest);

/**
 * @swagger
 * /api/leave/requests:
 *   get:
 *     summary: Get all leave requests
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *         description: Number of leave requests per page
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: Filter by user ID
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [SICK_LEAVE, CASUAL_LEAVE, ANNUAL_LEAVE, EMERGENCY_LEAVE, MATERNITY_LEAVE, PATERNITY_LEAVE, COMPENSATORY_LEAVE]
 *         description: Filter by leave type
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, MANAGER_APPROVED, HR_APPROVED, ADMIN_APPROVED, REJECTED, CANCELLED]
 *         description: Filter by status
 *       - in: query
 *         name: dateFrom
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter from date
 *       - in: query
 *         name: dateTo
 *         schema:
 *           type: string
 *           format: date
 *         description: Filter to date
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search in reason or user name
 *     responses:
 *       200:
 *         description: Leave requests retrieved successfully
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
 *                   example: Leave requests retrieved successfully
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/LeaveRequest'
 *                 pagination:
 *                   $ref: '#/components/schemas/PaginatedResponse/properties/pagination'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/requests', authenticateToken, leaveController.getLeaveRequests);

// View leave requests for a specific user — own record only for EMPLOYEE
router.get('/requests/user/:userId', authenticateToken, (req, res, next) => {
  const requesterRole = (req as any).user?.role as string;
  const requesterId = (req as any).user?.userId as string;
  if (requesterRole === 'EMPLOYEE' && req.params.userId !== requesterId) {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }
  return next();
}, (req, res) => {
  (leaveController.getLeaveRequests as any)({
    ...req,
    query: { ...req.query, userId: req.params.userId },
  }, res);
});

// View team leave requests — only the matching manager, or HR/Admin
router.get('/requests/team/:managerId', authenticateToken, (req, res, next) => {
  const requesterRole = (req as any).user?.role as string;
  const requesterId = (req as any).user?.userId as string;
  if (requesterRole === 'EMPLOYEE' ||
      (requesterRole === 'MANAGER' && req.params.managerId !== requesterId)) {
    return res.status(403).json({ success: false, message: 'Access denied' });
  }
  return next();
}, (req, res) => {
  (leaveController.getLeaveRequests as any)({
    ...req,
    query: { ...req.query, managerId: req.params.managerId },
  }, res);
});

/**
 * @swagger
 * /api/leave/requests/{id}:
 *   get:
 *     summary: Get leave request by ID
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Leave request ID
 *     responses:
 *       200:
 *         description: Leave request retrieved successfully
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
 *                   example: Leave request retrieved successfully
 *                 data:
 *                   $ref: '#/components/schemas/LeaveRequest'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Leave request not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/requests/:id', authenticateToken, validateLeaveRequestId, leaveController.getLeaveRequestById);

/**
 * @swagger
 * /api/leave/requests/{id}:
 *   put:
 *     summary: Update leave request
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Leave request ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               startDate:
 *                 type: string
 *                 format: date
 *                 example: 2024-01-15
 *               endDate:
 *                 type: string
 *                 format: date
 *                 example: 2024-01-17
 *               type:
 *                 type: string
 *                 enum: [SICK_LEAVE, CASUAL_LEAVE, ANNUAL_LEAVE, EMERGENCY_LEAVE, MATERNITY_LEAVE, PATERNITY_LEAVE, COMPENSATORY_LEAVE]
 *                 example: ANNUAL_LEAVE
 *               reason:
 *                 type: string
 *                 example: Family vacation
 *               isHalfDay:
 *                 type: boolean
 *                 example: false
 *               halfDayType:
 *                 type: string
 *                 enum: [first_half, second_half]
 *                 example: first_half
 *     responses:
 *       200:
 *         description: Leave request updated successfully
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
 *                   example: Leave request updated successfully
 *                 data:
 *                   $ref: '#/components/schemas/LeaveRequest'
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
 *       404:
 *         description: Leave request not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/requests/:id', authenticateToken, validateLeaveRequestId, validateUpdateLeaveRequest, leaveController.updateLeaveRequest);
router.delete('/requests/:id', authenticateToken, requireAdmin, validateLeaveRequestId, leaveController.deleteLeaveRequest);

/**
 * @swagger
 * /api/leave/requests/{id}/cancel:
 *   post:
 *     summary: Cancel leave request
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Leave request ID
 *     responses:
 *       200:
 *         description: Leave request cancelled successfully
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
 *                   example: Leave request cancelled successfully
 *       400:
 *         description: Invalid request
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
 *       404:
 *         description: Leave request not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/requests/:id/cancel', authenticateToken, validateLeaveRequestId, leaveController.cancelLeaveRequest);

/**
 * @swagger
 * /api/leave/requests/{id}/approve:
 *   post:
 *     summary: Approve leave request
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Leave request ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               comments:
 *                 type: string
 *                 example: Approved for family vacation
 *     responses:
 *       200:
 *         description: Leave request approved successfully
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
 *                   example: Leave request manager approved successfully
 *                 data:
 *                   $ref: '#/components/schemas/LeaveRequest'
 *       400:
 *         description: Invalid request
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
 *         description: Forbidden - Insufficient permissions
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Leave request not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/requests/:id/approve', authenticateToken, validateLeaveRequestId, validateApprovalData, leaveController.approveLeaveRequest);

/**
 * @swagger
 * /api/leave/requests/{id}/reject:
 *   post:
 *     summary: Reject leave request
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Leave request ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [rejectionReason]
 *             properties:
 *               rejectionReason:
 *                 type: string
 *                 example: Insufficient staff coverage
 *     responses:
 *       200:
 *         description: Leave request rejected successfully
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
 *                   example: Leave request rejected successfully
 *                 data:
 *                   $ref: '#/components/schemas/LeaveRequest'
 *       400:
 *         description: Invalid request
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
 *         description: Forbidden - Insufficient permissions
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Leave request not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/requests/:id/reject', authenticateToken, validateLeaveRequestId, validateRejectionData, leaveController.rejectLeaveRequest);

/**
 * @swagger
 * /api/leave/stats:
 *   get:
 *     summary: Get leave statistics
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         schema:
 *           type: string
 *         description: User ID (optional, defaults to all users for HR/Admin)
 *     responses:
 *       200:
 *         description: Leave statistics retrieved successfully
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
 *                   example: Leave statistics retrieved successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     totalRequests:
 *                       type: integer
 *                       example: 25
 *                     pendingRequests:
 *                       type: integer
 *                       example: 5
 *                     approvedRequests:
 *                       type: integer
 *                       example: 18
 *                     rejectedRequests:
 *                       type: integer
 *                       example: 2
 *                     leaveTypeStats:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           type:
 *                             type: string
 *                             example: ANNUAL_LEAVE
 *                           totalDays:
 *                             type: number
 *                             example: 15
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/calendar', authenticateToken, leaveController.getLeaveCalendar);

router.get('/stats', authenticateToken, leaveController.getLeaveStats);

// Leave Types and Balances
router.get('/types', authenticateToken, leaveController.getLeaveTypes);
router.get('/balances/:userId', authenticateToken, requireSelfOrManagerAccess, leaveController.getLeaveBalances);

// Manager approval delegation (a manager designates an acting approver)
router.get('/delegations', authenticateToken, leaveController.listDelegations);
router.post(
  '/delegations',
  authenticateToken,
  body('delegateId').isUUID().withMessage('delegateId must be a valid UUID'),
  body('startDate').optional({ nullable: true }).isISO8601().withMessage('startDate must be a valid ISO 8601 date'),
  body('endDate').optional({ nullable: true }).isISO8601().withMessage('endDate must be a valid ISO 8601 date'),
  validateRequest,
  leaveController.createDelegation,
);
router.delete('/delegations/:id', authenticateToken, param('id').isUUID().withMessage('Delegation ID must be a valid UUID'), validateRequest, leaveController.deleteDelegation);

// Bulk approve/reject/cancel leave requests — HR/Admin only
router.post('/bulk/approve', authenticateToken, requireHR, leaveController.bulkApproveLeaveRequests);
router.post('/bulk/reject', authenticateToken, requireHR, leaveController.bulkRejectLeaveRequests);
router.post('/bulk/cancel', authenticateToken, requireHR, leaveController.bulkCancelLeaveRequests);

// Public Holiday Management Routes

/**
 * @swagger
 * /api/leave/holidays:
 *   post:
 *     summary: Create a new public holiday
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, date]
 *             properties:
 *               name:
 *                 type: string
 *                 example: New Year's Day
 *               date:
 *                 type: string
 *                 format: date
 *                 example: 2024-01-01
 *               description:
 *                 type: string
 *                 example: Public holiday for New Year
 *               isRecurring:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Public holiday created successfully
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
 *                   example: Public holiday created successfully
 *                 data:
 *                   $ref: '#/components/schemas/PublicHoliday'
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
router.post('/holidays', authenticateToken, requireHR, validateCreateHoliday, leaveController.createHoliday);

/**
 * @swagger
 * /api/leave/holidays:
 *   get:
 *     summary: Get all public holidays
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *         description: Number of holidays per page
 *       - in: query
 *         name: year
 *         schema:
 *           type: integer
 *         description: Filter by year
 *       - in: query
 *         name: isRecurring
 *         schema:
 *           type: boolean
 *         description: Filter by recurring status
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search in holiday name or description
 *     responses:
 *       200:
 *         description: Public holidays retrieved successfully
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
 *                   example: Public holidays retrieved successfully
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/PublicHoliday'
 *                 pagination:
 *                   $ref: '#/components/schemas/PaginatedResponse/properties/pagination'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/holidays', authenticateToken, query('year').optional().isInt({ min: 2000, max: 2100 }).withMessage('year must be a valid year'), validateRequest, leaveController.getHolidays);

/**
 * @swagger
 * /api/leave/holidays/upcoming:
 *   get:
 *     summary: Get upcoming public holidays
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 20
 *           default: 5
 *         description: Number of upcoming holidays to retrieve
 *     responses:
 *       200:
 *         description: Upcoming holidays retrieved successfully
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
 *                   example: Upcoming holidays retrieved successfully
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/PublicHoliday'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/holidays/upcoming', authenticateToken, leaveController.getUpcomingHolidays);

/**
 * @swagger
 * /api/leave/holidays/{id}:
 *   get:
 *     summary: Get public holiday by ID
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Holiday ID
 *     responses:
 *       200:
 *         description: Public holiday retrieved successfully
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
 *                   example: Public holiday retrieved successfully
 *                 data:
 *                   $ref: '#/components/schemas/PublicHoliday'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Public holiday not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/holidays/:id', authenticateToken, validateHolidayId, leaveController.getHolidayById);

/**
 * @swagger
 * /api/leave/holidays/{id}:
 *   put:
 *     summary: Update public holiday
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Holiday ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: New Year's Day
 *               date:
 *                 type: string
 *                 format: date
 *                 example: 2024-01-01
 *               description:
 *                 type: string
 *                 example: Public holiday for New Year
 *               isRecurring:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       200:
 *         description: Public holiday updated successfully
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
 *                   example: Public holiday updated successfully
 *                 data:
 *                   $ref: '#/components/schemas/PublicHoliday'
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
 *       404:
 *         description: Public holiday not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/holidays/:id', authenticateToken, requireHR, validateHolidayId, validateUpdateHoliday, leaveController.updateHoliday);

/**
 * @swagger
 * /api/leave/holidays/{id}:
 *   delete:
 *     summary: Delete public holiday
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Holiday ID
 *     responses:
 *       200:
 *         description: Public holiday deleted successfully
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
 *                   example: Public holiday deleted successfully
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
 *       404:
 *         description: Public holiday not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete('/holidays/:id', authenticateToken, requireHR, validateHolidayId, leaveController.deleteHoliday);

/**
 * @swagger
 * /api/leave/holidays/recurring:
 *   post:
 *     summary: Create recurring holidays for a year
 *     tags: [Leave Management]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               year:
 *                 type: integer
 *                 example: 2024
 *                 description: Year to create recurring holidays for
 *     responses:
 *       201:
 *         description: Recurring holidays created successfully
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
 *                   example: Created 5 recurring holidays for 2024
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/PublicHoliday'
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
router.post('/holidays/recurring', authenticateToken, requireHR, leaveController.createRecurringHolidays);

export default router;
