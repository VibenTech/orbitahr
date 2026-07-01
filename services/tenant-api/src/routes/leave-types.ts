import { Router } from 'express'
import { LeaveTypeController } from '../controllers/leaveTypeController'
import { authenticateToken } from '../middleware/auth'
import { body, param, query } from 'express-validator'
import { validateRequest } from '../middleware/validation'

const router = Router()
const leaveTypeController = new LeaveTypeController()


router.post('/',
  authenticateToken,
  [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Name is required')
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be between 2 and 100 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Description must be at most 500 characters'),
    body('maxDaysPerYear')
      .isInt({ min: 1, max: 365 })
      .withMessage('Max days per year must be an integer between 1 and 365')
      .toInt(),
    body('isPaid').optional().isBoolean().withMessage('isPaid must be a boolean'),
    body('requiresApproval').optional().isBoolean().withMessage('requiresApproval must be a boolean'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
  ],
  validateRequest,
  leaveTypeController.createLeaveType
)


router.get('/',
  authenticateToken,
  [
    query('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    query('search').optional().isString().withMessage('search must be a string')
  ],
  validateRequest,
  leaveTypeController.getLeaveTypes
)


router.get('/usage-stats',
  authenticateToken,
  leaveTypeController.getLeaveTypeUsageStats
)


router.get('/:id',
  authenticateToken,
  [
    param('id').isUUID().withMessage('Invalid leave type ID')
  ],
  validateRequest,
  leaveTypeController.getLeaveTypeById
)


router.put('/:id',
  authenticateToken,
  [
    param('id').isUUID().withMessage('Invalid leave type ID'),
    body('name')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('Name cannot be empty')
      .isLength({ min: 2, max: 100 })
      .withMessage('Name must be between 2 and 100 characters'),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 500 })
      .withMessage('Description must be at most 500 characters'),
    body('maxDaysPerYear')
      .optional()
      .isInt({ min: 1, max: 365 })
      .withMessage('Max days per year must be an integer between 1 and 365')
      .toInt(),
    body('isPaid').optional().isBoolean().withMessage('isPaid must be a boolean'),
    body('requiresApproval').optional().isBoolean().withMessage('requiresApproval must be a boolean'),
    body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
  ],
  validateRequest,
  leaveTypeController.updateLeaveType
)


router.delete('/:id',
  authenticateToken,
  [
    param('id').isUUID().withMessage('Invalid leave type ID')
  ],
  validateRequest,
  leaveTypeController.deleteLeaveType
)

export default router
