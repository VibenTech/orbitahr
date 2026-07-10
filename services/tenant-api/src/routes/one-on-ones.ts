import { Router } from 'express';
import { OneOnOneController } from '../controllers/oneOnOneController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new OneOnOneController();

router.use(authenticateToken);

// Read — any authenticated workspace member; the service limits rows to
// meetings the caller is a party to unless they hold a broader scope.
router.get('/', requirePermission('employee:view'), controller.list);
router.get('/:id', requirePermission('employee:view'), controller.getById);

// Write — scheduling a 1:1 is a basic team action; the organizer is always
// forced to the caller's own employee record server-side.
router.post('/', requirePermission('employee:view'), controller.create);
router.post('/bulk', requirePermission('employee:view'), controller.bulk);
router.patch('/:id', requirePermission('employee:view'), controller.update);
router.put('/:id', requirePermission('employee:view'), controller.update);
router.delete('/:id', requirePermission('employee:view'), controller.remove);

export default router;
