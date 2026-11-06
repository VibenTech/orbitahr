import { Router } from 'express';
import { body } from 'express-validator';
import { AttendanceController } from '../controllers/attendanceController';
import { authenticateToken, requirePermission, requireAnyPermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new AttendanceController();

router.use(authenticateToken);

/* Body rules. Each is built by a factory rather than shared — an
   express-validator chain is a mutable object, so calling `.optional()` on a
   shared chain would relax the stricter route too.

   A punch time is either "HH:mm" or a full ISO timestamp; the service rejects
   anything else, but validating here keeps the 400 shaped like the rest of the
   API instead of relying on a thrown Error. */
const TIME_RE = /^(([01]?\d|2[0-3]):[0-5]\d)$/;

const punchTimeRule = (field: string, label: string) =>
  body(field)
    .optional({ values: 'falsy' })
    .custom((v: unknown) => typeof v === 'string' && (TIME_RE.test(v.trim()) || !Number.isNaN(Date.parse(v))))
    .withMessage(`${label} must be HH:mm or a valid ISO timestamp`);

const breakMinutesRule = () =>
  body('breakMinutes').optional().isInt({ min: 0 }).withMessage('Break minutes must be a non-negative whole number');

const dateRule = () =>
  body('date').optional({ values: 'falsy' }).isISO8601().withMessage('Date must be a valid date');

const coordinateRules = () => [
  body('latitude').optional().isFloat({ min: -90, max: 90 }).withMessage('Latitude must be between -90 and 90'),
  body('longitude').optional().isFloat({ min: -180, max: 180 }).withMessage('Longitude must be between -180 and 180'),
];

const validateCreateAttendance = [
  body('employeeId').optional().isString().bail().trim().notEmpty().withMessage('Employee is required'),
  dateRule(),
  punchTimeRule('checkIn', 'Check-in'),
  punchTimeRule('checkOut', 'Check-out'),
  breakMinutesRule(),
  validateRequest,
];

const validateUpdateAttendance = [
  punchTimeRule('checkIn', 'Check-in'),
  punchTimeRule('checkOut', 'Check-out'),
  breakMinutesRule(),
  validateRequest,
];

const validatePunch = [...coordinateRules(), validateRequest];

// Self-service punching — gated by time-clock:create, NOT attendance:create.
// attendance:create also means "HR records attendance for anyone", so tying the
// punch clock to it put a check-in widget in front of every admin. The default
// Employee, People Manager and HR Manager roles hold time-clock:create
// (rbacSeed.ts); Super Admin doesn't, and opts in from Roles & Permissions.
// The controller always punches the actor's own linked employee record.
router.post('/check-in', requirePermission('time-clock:create'), validatePunch, controller.checkIn);
router.post('/check-out', requirePermission('time-clock:create'), validatePunch, controller.checkOut);
router.post('/break/start', requirePermission('time-clock:create'), controller.startBreak);
router.post('/break/end', requirePermission('time-clock:create'), controller.endBreak);
// The punch card reads today's own record, so a time-clock grant alone is enough.
router.get('/today', requireAnyPermission(['time-clock:create', 'attendance:view']), controller.getToday);

// Clock-in rules (attendance policy) — read for viewers, write for editors.
router.get('/policy', requirePermission('attendance:view'), controller.getPolicy);
router.put('/policy', requireAnyPermission(['attendance:edit', 'settings:edit']), controller.updatePolicy);

// CSV export — same scope/filters as list. Registered before "/:id" so it isn't captured as an id.
router.get('/export', requirePermission('attendance:view'), controller.exportCsv);

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/', requirePermission('attendance:view'), controller.list);
router.get('/:id', requirePermission('attendance:view'), controller.getById);

// Write — manual entry / edits (HR/Admin/Manager).
router.post('/', requirePermission('attendance:create'), validateCreateAttendance, controller.create);
// delete | archive | restore — the controller re-checks the specific permission
// per action (archive/restore need attendance:edit, delete needs attendance:delete)
// and enforces row-level scope on every target record.
router.post('/bulk', requireAnyPermission(['attendance:edit', 'attendance:delete']), controller.bulk);
// Patch also covers approve/reject (status: APPROVED/REJECTED), which only needs attendance:approve.
router.patch('/:id', requireAnyPermission(['attendance:edit', 'attendance:approve']), validateUpdateAttendance, controller.update);
router.put('/:id', requireAnyPermission(['attendance:edit', 'attendance:approve']), validateUpdateAttendance, controller.update);
router.delete('/:id', requirePermission('attendance:delete'), controller.remove);

export default router;
