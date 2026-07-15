import { Router } from 'express';
import { body, query } from 'express-validator';
import { LeaveBalanceController } from '../controllers/leaveBalanceController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new LeaveBalanceController();

const validateList = [
  query('year').optional().isInt({ min: 2000, max: 2100 }).withMessage('year must be a valid year'),
  validateRequest,
];

// A balance is a day count — every component must be zero or positive. The
// service additionally rejects used > allocated + carryOver.
const balanceFields = (required: boolean) => [
  required
    ? body('employeeId').isString().trim().notEmpty().withMessage('Employee is required')
    : body('employeeId').optional().isString().trim().notEmpty(),
  required
    ? body('leaveTypeId').isString().trim().notEmpty().withMessage('Leave type is required')
    : body('leaveTypeId').optional().isString().trim().notEmpty(),
  body('year').optional().isInt({ min: 2000, max: 2100 }).withMessage('year must be a valid year'),
  body('allocated').optional().isFloat({ min: 0 }).withMessage('Allocated cannot be negative'),
  body('used').optional().isFloat({ min: 0 }).withMessage('Used cannot be negative'),
  body('carryOver').optional().isFloat({ min: 0 }).withMessage('Carryover cannot be negative'),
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

// Write — manual balance adjustments (HR/Admin). The controller narrows each
// write to the actor's own/team/department scope before it reaches the service.
router.post('/', requirePermission('leave:edit'), balanceFields(true), controller.create);
router.post('/bulk', requirePermission('leave:delete'), validateBulk, controller.bulk);
router.patch('/:id', requirePermission('leave:edit'), balanceFields(false), controller.update);
router.put('/:id', requirePermission('leave:edit'), balanceFields(false), controller.update);
router.delete('/:id', requirePermission('leave:delete'), controller.remove);

export default router;
