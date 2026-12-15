import { Router } from 'express';
import { body, query } from 'express-validator';
import { LeaveEncashmentController } from '../controllers/leaveEncashmentController';
import { authenticateToken, requirePermission, requireAnyPermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new LeaveEncashmentController();

const ENCASHMENT_STATUSES = ['pending', 'approved', 'rejected'];

const validateList = [
  query('status').optional().isIn(ENCASHMENT_STATUSES).withMessage(`status must be one of: ${ENCASHMENT_STATUSES.join(', ')}`),
  validateRequest,
];

const validateCreate = [
  body('leaveTypeId').isString().trim().notEmpty().withMessage('Leave type is required'),
  body('days').isFloat({ gt: 0 }).withMessage('Days must be greater than zero'),
  body('employeeId').optional().isString().trim().notEmpty().withMessage('Choose an employee'),
  body('notes').optional().isString().trim().isLength({ max: 500 }).withMessage('Notes must be at most 500 characters'),
  validateRequest,
];

const validateBulk = [
  body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
  body('ids.*').isString().trim().notEmpty().withMessage('each id must be a non-empty string'),
  body('action').isIn(['delete', 'archive', 'restore', 'approve', 'reject']).withMessage('action must be delete, archive, restore, approve or reject'),
  validateRequest,
];

router.use(authenticateToken);

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/', requirePermission('leave-encashment:view'), validateList, controller.list);
router.get('/:id', requirePermission('leave-encashment:view'), controller.getById);

// Write. Archive/restore is edit-grade; only a hard delete needs the delete
// permission — the controller re-checks per action and narrows to in-scope rows.
router.post('/', requirePermission('leave-encashment:create'), validateCreate, controller.create);
router.post('/bulk', requireAnyPermission(['leave-encashment:edit', 'leave-encashment:delete']), validateBulk, controller.bulk);
router.delete('/:id', requirePermission('leave-encashment:delete'), controller.remove);

// Generic status-change entry point (mirrors approve/reject below) — the
// module UI's bulk/single-row actions call this rather than the dedicated
// routes, so it carries the same approve-permission gate.
// Changing a pending request's days or type takes `edit`; the controller tells them apart.
router.patch('/:id', requireAnyPermission(['leave-encashment:approve', 'leave-encashment:edit']), controller.update);
router.put('/:id', requireAnyPermission(['leave-encashment:approve', 'leave-encashment:edit']), controller.update);

// Self-service cancel (the service additionally restricts it to the requester's
// own PENDING row) + HR/Admin approve/reject.
router.post('/:id/cancel', requireAnyPermission(['leave-encashment:create', 'leave-encashment:edit']), controller.cancel);
router.post('/:id/approve', requirePermission('leave-encashment:approve'), (req, res) => controller.transition(req, res, 'APPROVED'));
router.post('/:id/reject', requirePermission('leave-encashment:approve'), (req, res) => controller.transition(req, res, 'REJECTED'));

export default router;
