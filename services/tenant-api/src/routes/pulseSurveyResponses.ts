import { Router } from 'express';
import controller from '../controllers/pulseSurveyResponsesController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
router.use(authenticateToken);

// CRUD routes for responses
router.get('/', requirePermission('employees:edit') as any, controller.list);
router.get('/:id', requirePermission('employees:edit') as any, controller.getById);

router.post('/', controller.create); // Any authenticated workspace member can respond
router.patch('/:id', requirePermission('employees:edit') as any, controller.update);
router.put('/:id', requirePermission('employees:edit') as any, controller.update);
router.delete('/:id', requirePermission('employees:edit') as any, controller.remove);

export default router;
