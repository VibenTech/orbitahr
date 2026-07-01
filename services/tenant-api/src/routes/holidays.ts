import { Router } from 'express';
import { body, param } from 'express-validator';
import { HolidayController } from '../controllers/holidayController';
import { authenticateToken, requireHR } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const holidayController = new HolidayController();

// Validation middleware
const validateCreateHoliday = [
  body('name').notEmpty().trim().isLength({ min: 1, max: 100 }).withMessage('Holiday name is required and must be less than 100 characters'),
  body('startDate').isISO8601().withMessage('Valid startDate is required'),
  body('endDate').optional().isISO8601().withMessage('endDate must be a valid date'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('isRecurring').optional().isBoolean().withMessage('isRecurring must be a boolean'),
  validateRequest
];

const validateUpdateHoliday = [
  body('name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Holiday name must be less than 100 characters'),
  body('startDate').optional().isISO8601().withMessage('startDate must be a valid date'),
  body('endDate').optional().isISO8601().withMessage('endDate must be a valid date'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('isRecurring').optional().isBoolean().withMessage('isRecurring must be a boolean'),
  validateRequest
];

const validateHolidayId = [
  param('id').isLength({ min: 1 }).withMessage('Valid holiday ID is required'),
  validateRequest
];




router.get('/upcoming', authenticateToken, holidayController.getUpcomingHolidays);
router.get('/', authenticateToken, holidayController.getHolidays);


router.post('/', authenticateToken, requireHR, validateCreateHoliday, holidayController.createHoliday);


router.get('/:id', authenticateToken, validateHolidayId, holidayController.getHolidayById);


router.put('/:id', authenticateToken, requireHR, validateHolidayId, validateUpdateHoliday, holidayController.updateHoliday);


router.delete('/:id', authenticateToken, requireHR, validateHolidayId, holidayController.deleteHoliday);

export default router;
