import { Router } from 'express';
import { AttendanceController } from '../controllers/attendanceController';
import { authenticateToken, requirePermission, requireAnyPermission } from '../middleware/auth';

const router = Router();
const controller = new AttendanceController();

router.use(authenticateToken);

// Self-service — any authenticated employee with attendance:create can clock in/out.
router.post('/check-in', requirePermission('attendance:create'), controller.checkIn);
router.post('/check-out', requirePermission('attendance:create'), controller.checkOut);
router.post('/break/start', requirePermission('attendance:create'), controller.startBreak);
router.post('/break/end', requirePermission('attendance:create'), controller.endBreak);
router.get('/today', requirePermission('attendance:view'), controller.getToday);

// Clock-in rules (attendance policy) — read for viewers, write for editors.
router.get('/policy', requirePermission('attendance:view'), controller.getPolicy);
router.put('/policy', requireAnyPermission(['attendance:edit', 'settings:edit']), controller.updatePolicy);

// CSV export — same scope/filters as list. Registered before "/:id" so it isn't captured as an id.
router.get('/export', requirePermission('attendance:view'), controller.exportCsv);

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/', requirePermission('attendance:view'), controller.list);
router.get('/:id', requirePermission('attendance:view'), controller.getById);

// Write — manual entry / edits (HR/Admin/Manager).
router.post('/', requirePermission('attendance:create'), controller.create);
// delete | archive | restore — the controller re-checks the specific permission
// per action (archive/restore need attendance:edit, delete needs attendance:delete)
// and enforces row-level scope on every target record.
router.post('/bulk', requireAnyPermission(['attendance:edit', 'attendance:delete']), controller.bulk);
// Patch also covers approve/reject (status: APPROVED/REJECTED), which only needs attendance:approve.
router.patch('/:id', requireAnyPermission(['attendance:edit', 'attendance:approve']), controller.update);
router.put('/:id', requireAnyPermission(['attendance:edit', 'attendance:approve']), controller.update);
router.delete('/:id', requirePermission('attendance:delete'), controller.remove);

export default router;
