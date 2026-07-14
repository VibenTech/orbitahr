import { Router } from 'express';
import { body, query } from 'express-validator';
import { LeaveController } from '../controllers/leaveController';
import { authenticateToken, requirePermission, requireAnyPermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { escapeFreeTextOptional } from '../utils/sanitizeText';

const router = Router();
const controller = new LeaveController();

const LEAVE_STATUSES = ['pending', 'pending_manager', 'pending_hr', 'approved', 'rejected', 'cancelled'];

const validateList = [
  query('status').optional().isIn(LEAVE_STATUSES).withMessage(`status must be one of: ${LEAVE_STATUSES.join(', ')}`),
  query('limit').optional().isInt({ min: 1, max: 500 }).withMessage('limit must be between 1 and 500'),
  query('offset').optional().isInt({ min: 0 }).withMessage('offset must be zero or greater'),
  validateRequest,
];

const validateCreate = [
  body('leaveTypeId').isString().trim().notEmpty().withMessage('Leave type is required'),
  body('startDate').isISO8601().withMessage('Valid start date is required'),
  body('endDate').isISO8601().withMessage('Valid end date is required'),
  body('halfDay').optional().isBoolean().withMessage('halfDay must be a boolean'),
  body('employeeId').optional().isString().trim().notEmpty().withMessage('employeeId must be a non-empty string'),
  body('reason').optional().trim().isLength({ max: 500 }).withMessage('Reason must be 500 characters or fewer').customSanitizer(escapeFreeTextOptional),
  // The upload widget stores a MinIO object key (not a URL), same as expense.receiptUrl.
  body('documentUrl').optional({ values: 'falsy' }).isString().trim().isLength({ max: 500 }).withMessage('documentUrl must be an upload reference'),
  validateRequest,
];

const validateUpdate = [
  body('status').optional().isIn(LEAVE_STATUSES).withMessage(`status must be one of: ${LEAVE_STATUSES.join(', ')}`),
  body('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  body('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  body('halfDay').optional().isBoolean().withMessage('halfDay must be a boolean'),
  body('reason').optional().trim().isLength({ max: 500 }).withMessage('Reason must be 500 characters or fewer').customSanitizer(escapeFreeTextOptional),
  // The upload widget stores a MinIO object key (not a URL), same as expense.receiptUrl.
  body('documentUrl').optional({ values: 'falsy' }).isString().trim().isLength({ max: 500 }).withMessage('documentUrl must be an upload reference'),
  validateRequest,
];

const validateBulk = [
  body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
  body('ids.*').isString().trim().notEmpty().withMessage('each id must be a non-empty string'),
  body('action').isIn(['delete', 'archive', 'restore']).withMessage('action must be delete, archive or restore'),
  validateRequest,
];

router.use(authenticateToken);

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/', requirePermission('leave:view'), validateList, controller.list);
router.get('/:id', requirePermission('leave:view'), controller.getById);

// Write
router.post('/', requirePermission('leave:create'), validateCreate, controller.create);
// Archive/restore is edit-grade; only a hard delete needs leave:delete. The controller
// re-checks the action-specific permission and narrows the batch to in-scope rows.
router.post('/bulk', requireAnyPermission(['leave:edit', 'leave:delete']), validateBulk, controller.bulk);
router.post('/:id/cancel', requireAnyPermission(['leave:create', 'leave:edit']), controller.cancel);
// Patch also covers approve/reject (status: approved/rejected), which only needs leave:approve.
router.patch('/:id', requireAnyPermission(['leave:edit', 'leave:approve']), validateUpdate, controller.update);
router.put('/:id', requireAnyPermission(['leave:edit', 'leave:approve']), validateUpdate, controller.update);
router.delete('/:id', requirePermission('leave:delete'), controller.remove);

export default router;
