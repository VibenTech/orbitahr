import { Router } from 'express';
import { body, query } from 'express-validator';
import { ExpenseController } from '../controllers/expenseController';
import { authenticateToken, requireAnyPermission, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new ExpenseController();

router.use(authenticateToken);

const paginationValidation = [
  query('limit').optional().isInt({ min: 1, max: 200 }),
  query('offset').optional().isInt({ min: 0 }),
];

const expenseWriteValidation = [
  body('amount').notEmpty().withMessage('Amount is required').isNumeric().withMessage('Amount must be numeric'),
  body('categoryId').optional().isString(),
  body('date').optional().isISO8601().withMessage('Date must be valid ISO8601'),
];

// An edit sends only what changed, so nothing is required, but what is sent is checked.
const expensePatchValidation = [
  body('amount').optional().isNumeric().withMessage('Amount must be numeric'),
  body('categoryId').optional().isString(),
  body('date').optional().isISO8601().withMessage('Date must be valid ISO8601'),
];

const categoryWriteValidation = [
  body('name').notEmpty().withMessage('Category name is required'),
];
// Renaming, reordering and deactivating each send only what changed.
const categoryPatchValidation = [
  body('name').optional().trim().notEmpty().withMessage('Category name is required'),
];

// Categories (master data) — read open, write is HR/Admin.
router.get('/categories', controller.listCategories);
router.post('/categories', requirePermission('settings:edit'), categoryWriteValidation, validateRequest, controller.createCategory);
router.get('/categories/:id', controller.getCategory);
router.patch('/categories/:id', requirePermission('settings:edit'), categoryPatchValidation, validateRequest, controller.updateCategory);
router.delete('/categories/:id', requirePermission('settings:edit'), controller.removeCategory);

router.get('/analytics', requirePermission('expense:view'), controller.analytics);

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/', requirePermission('expense:view'), paginationValidation, validateRequest, controller.list);
router.get('/:id', requirePermission('expense:view'), controller.getById);

// Write
router.post('/', requirePermission('expense:create'), expenseWriteValidation, validateRequest, controller.create);
router.post('/bulk', requirePermission('expense:delete'), controller.bulk);
// The claimant may also change or withdraw their own claim while it's pending
// (`expense:create`); the controller checks whose claim it is.
router.patch('/:id', requireAnyPermission(['expense:edit', 'expense:create']), expensePatchValidation, validateRequest, controller.update);
router.put('/:id', requireAnyPermission(['expense:edit', 'expense:create']), expensePatchValidation, validateRequest, controller.update);
router.delete('/:id', requireAnyPermission(['expense:delete', 'expense:create']), controller.remove);

// Status transitions
router.post('/:id/approve', requirePermission('expense:approve'), (req, res) => controller.transition(req, res, 'APPROVED'));
router.post('/:id/reject', requirePermission('expense:approve'), (req, res) => controller.transition(req, res, 'REJECTED'));
router.post('/:id/reimburse', requirePermission('expense:approve'), (req, res) => controller.transition(req, res, 'REIMBURSED'));

export default router;
