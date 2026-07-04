import { Router } from 'express';
import { LeaveController } from '../controllers/leaveController';
import { authenticateToken, requirePermission, requireScopeAccess } from '../middleware/auth';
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


router.post('/requests', authenticateToken, idempotencyResponseCache(), validateCreateLeaveRequest, leaveController.createLeaveRequest);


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


router.get('/requests/:id', authenticateToken, validateLeaveRequestId, leaveController.getLeaveRequestById);


router.put('/requests/:id', authenticateToken, validateLeaveRequestId, validateUpdateLeaveRequest, leaveController.updateLeaveRequest);
router.delete('/requests/:id', authenticateToken, requirePermission('leave:delete'), validateLeaveRequestId, leaveController.deleteLeaveRequest);


router.post('/requests/:id/cancel', authenticateToken, validateLeaveRequestId, leaveController.cancelLeaveRequest);


router.post('/requests/:id/approve', authenticateToken, validateLeaveRequestId, validateApprovalData, leaveController.approveLeaveRequest);


router.post('/requests/:id/reject', authenticateToken, validateLeaveRequestId, validateRejectionData, leaveController.rejectLeaveRequest);


router.get('/calendar', authenticateToken, leaveController.getLeaveCalendar);

router.get('/stats', authenticateToken, leaveController.getLeaveStats);

// Leave Types and Balances
router.get('/types', authenticateToken, leaveController.getLeaveTypes);
router.get('/balances/:userId', authenticateToken, requireScopeAccess('leave', 'view'), leaveController.getLeaveBalances);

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
router.post('/bulk/approve', authenticateToken, requirePermission('leave:approve_all'), leaveController.bulkApproveLeaveRequests);
router.post('/bulk/reject', authenticateToken, requirePermission('leave:approve_all'), leaveController.bulkRejectLeaveRequests);
router.post('/bulk/cancel', authenticateToken, requirePermission('leave:approve_all'), leaveController.bulkCancelLeaveRequests);

// Public Holiday Management Routes


router.post('/holidays', authenticateToken, requirePermission('leave:manage_types'), validateCreateHoliday, leaveController.createHoliday);


router.get('/holidays', authenticateToken, query('year').optional().isInt({ min: 2000, max: 2100 }).withMessage('year must be a valid year'), validateRequest, leaveController.getHolidays);


router.get('/holidays/upcoming', authenticateToken, leaveController.getUpcomingHolidays);


router.get('/holidays/:id', authenticateToken, validateHolidayId, leaveController.getHolidayById);


router.put('/holidays/:id', authenticateToken, requirePermission('leave:manage_types'), validateHolidayId, validateUpdateHoliday, leaveController.updateHoliday);


router.delete('/holidays/:id', authenticateToken, requirePermission('leave:manage_types'), validateHolidayId, leaveController.deleteHoliday);


router.post('/holidays/recurring', authenticateToken, requirePermission('leave:manage_types'), leaveController.createRecurringHolidays);

export default router;
