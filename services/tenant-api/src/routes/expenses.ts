import { Router } from 'express';
import { ExpenseController } from '../controllers/expenseController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new ExpenseController();

router.use(authenticateToken);

// Categories (master data) — read open, write is HR/Admin.
router.get('/categories', controller.listCategories);
router.post('/categories', requirePermission('settings:edit'), controller.createCategory);
router.patch('/categories/:id', requirePermission('settings:edit'), controller.updateCategory);
router.delete('/categories/:id', requirePermission('settings:edit'), controller.removeCategory);

router.get('/analytics', requirePermission('expense:view'), controller.analytics);

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/', requirePermission('expense:view'), controller.list);
router.get('/:id', requirePermission('expense:view'), controller.getById);

// Write
router.post('/', requirePermission('expense:create'), controller.create);
router.post('/bulk', requirePermission('expense:delete'), controller.bulk);
router.patch('/:id', requirePermission('expense:edit'), controller.update);
router.put('/:id', requirePermission('expense:edit'), controller.update);
router.delete('/:id', requirePermission('expense:delete'), controller.remove);

// Status transitions
router.post('/:id/approve', requirePermission('expense:approve'), (req, res) => controller.transition(req, res, 'APPROVED'));
router.post('/:id/reject', requirePermission('expense:approve'), (req, res) => controller.transition(req, res, 'REJECTED'));
router.post('/:id/reimburse', requirePermission('expense:approve'), (req, res) => controller.transition(req, res, 'REIMBURSED'));

export default router;
