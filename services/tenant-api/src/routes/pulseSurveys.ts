import { Router } from 'express';
import controller from '../controllers/pulseSurveysController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// Summary statistics endpoint (must be declared before :id parameter)
router.get('/summary', controller.getSummary);

// Standard CRUD routes
router.get('/', controller.list);
router.get('/:id', controller.getById);

router.post('/', requirePermission('employees:edit') as any, controller.create);
router.post('/bulk', requirePermission('employees:edit') as any, controller.bulk);
router.post('/:id/duplicate', requirePermission('employees:edit') as any, controller.duplicate);
router.patch('/:id', requirePermission('employees:edit') as any, controller.update);
router.put('/:id', requirePermission('employees:edit') as any, controller.update);
router.delete('/:id', requirePermission('employees:edit') as any, controller.remove);

export default router;
