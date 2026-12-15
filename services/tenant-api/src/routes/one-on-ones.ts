import { Router } from 'express';
import { body } from 'express-validator';
import { OneOnOneController } from '../controllers/oneOnOneController';
import { authenticateToken, requireAnyPermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new OneOnOneController();

router.use(authenticateToken);

const validateCreate = [
  body('attendeeId').optional().isString().bail().trim().notEmpty().withMessage('Attendee is required'),
  body('employeeId').optional().isString().bail().trim().notEmpty().withMessage('Attendee is required'),
  body('time').optional().matches(/^([01]?\d|2[0-3]):[0-5]\d$/).withMessage('Time must be 24-hour, like 14:30'),
  body('durationMinutes').optional().isInt({ min: 1, max: 1440 }).withMessage('Duration must be between 1 and 1440 minutes'),
  body('meetingLink').optional({ values: 'falsy' }).isURL().withMessage('Meeting link must be a valid URL'),
  body('agenda').optional().isString().isLength({ max: 5000 }).withMessage('Agenda cannot exceed 5000 characters'),
  body('notes').optional().isString().isLength({ max: 5000 }).withMessage('Notes cannot exceed 5000 characters'),
  validateRequest,
];

const validateUpdate = [
  body('time').optional().matches(/^([01]?\d|2[0-3]):[0-5]\d$/).withMessage('Time must be 24-hour, like 14:30'),
  body('durationMinutes').optional().isInt({ min: 1, max: 1440 }).withMessage('Duration must be between 1 and 1440 minutes'),
  body('meetingLink').optional({ values: 'falsy' }).isURL().withMessage('Meeting link must be a valid URL'),
  body('agenda').optional().isString().isLength({ max: 5000 }).withMessage('Agenda cannot exceed 5000 characters'),
  body('notes').optional().isString().isLength({ max: 5000 }).withMessage('Notes cannot exceed 5000 characters'),
  validateRequest,
];

router.get('/', requireAnyPermission(['employee:view', 'team:view']), controller.list);
router.get('/:id', requireAnyPermission(['employee:view', 'team:view']), controller.getById);

router.post('/', requireAnyPermission(['employee:view', 'team:view']), validateCreate, controller.create);
router.post('/bulk', requireAnyPermission(['employee:view', 'team:view']), controller.bulk);
router.patch('/:id', requireAnyPermission(['employee:view', 'team:view']), validateUpdate, controller.update);
router.put('/:id', requireAnyPermission(['employee:view', 'team:view']), validateUpdate, controller.update);
router.delete('/:id', requireAnyPermission(['employee:view', 'team:view']), controller.remove);

export default router;
