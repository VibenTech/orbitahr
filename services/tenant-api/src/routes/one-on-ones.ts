import { Router } from 'express';
import { OneOnOneController } from '../controllers/oneOnOneController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new OneOnOneController();

router.use(authenticateToken);

// Read — any authenticated workspace member; the service limits rows to
// meetings the caller is a party to unless they hold a broader scope.
//
// RBAC-B6: writes stay on employee:view rather than employee:create/edit/delete
// on purpose — the default seed (rbacSeed.ts) grants People Manager only
// view+approve on the employee module and Employee only view, so switching
// these to create/edit/delete would lock the primary users of this feature
// (managers and their reports scheduling their own 1:1s) out of it without a
// seeding change. The actual gap this closes is ownership enforcement:
// update/softDelete/bulkAction previously had none (any employee:view holder
// could edit or cancel any other pair's meeting) — oneOnOneService now
// requires the caller be the organizer or attendee (or hold the super-admin
// "see all" override) for every write, matching what create already did.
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
