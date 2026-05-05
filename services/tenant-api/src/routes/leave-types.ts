import { Router } from 'express'
import { LeaveTypeController } from '../controllers/leaveTypeController'
import { authenticateToken } from '../middleware/auth'
import { body, param, query } from 'express-validator'
import { validateRequest } from '../middleware/validation'

const router = Router()
const leaveTypeController = new LeaveTypeController()

/**
 * @swagger
 * /api/leave-types:
 *   post:
 *     summary: Create a new leave type
 *     tags: [Leave Types]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - maxDaysPerYear
 *             properties:
 *               name:
 *                 type: string
 *                 description: Name of the leave type
 *               description:
 *                 type: string
 *                 description: Description of the leave type
 *               maxDaysPerYear:
 *                 type: number
 *                 description: Maximum days allowed per year
 *               isPaid:
 *                 type: boolean
 *                 description: Whether the leave is paid
 *               requiresApproval:
 *                 type: boolean
 *                 description: Whether the leave requires approval
 *               isActive:
 *                 type: boolean
 *                 description: Whether the leave type is active
 *     responses:
 *       201:
 *         description: Leave type created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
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

/**
 * @swagger
 * /api/leave-types:
 *   get:
 *     summary: Get all leave types for the company
 *     tags: [Leave Types]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Filter by active status
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by name or description
 *     responses:
 *       200:
 *         description: Leave types retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       403:
 *         description: Access denied
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/',
  authenticateToken,
  [
    query('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
    query('search').optional().isString().withMessage('search must be a string')
  ],
  validateRequest,
  leaveTypeController.getLeaveTypes
)

/**
 * @swagger
 * /api/leave-types/usage-stats:
 *   get:
 *     summary: Get leave type usage statistics
 *     tags: [Leave Types]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Usage stats retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       403:
 *         description: Access denied
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/usage-stats',
  authenticateToken,
  leaveTypeController.getLeaveTypeUsageStats
)

/**
 * @swagger
 * /api/leave-types/{id}:
 *   get:
 *     summary: Get leave type by ID
 *     tags: [Leave Types]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Leave type ID
 *     responses:
 *       200:
 *         description: Leave type retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: Leave type not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/:id',
  authenticateToken,
  [
    param('id').isUUID().withMessage('Invalid leave type ID')
  ],
  validateRequest,
  leaveTypeController.getLeaveTypeById
)

/**
 * @swagger
 * /api/leave-types/{id}:
 *   put:
 *     summary: Update leave type
 *     tags: [Leave Types]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Leave type ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 description: Name of the leave type
 *               description:
 *                 type: string
 *                 description: Description of the leave type
 *               maxDaysPerYear:
 *                 type: number
 *                 description: Maximum days allowed per year
 *               isPaid:
 *                 type: boolean
 *                 description: Whether the leave is paid
 *               requiresApproval:
 *                 type: boolean
 *                 description: Whether the leave requires approval
 *               isActive:
 *                 type: boolean
 *                 description: Whether the leave type is active
 *     responses:
 *       200:
 *         description: Leave type updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Leave type not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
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

/**
 * @swagger
 * /api/leave-types/{id}:
 *   delete:
 *     summary: Delete leave type
 *     tags: [Leave Types]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Leave type ID
 *     responses:
 *       200:
 *         description: Leave type deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Bad request
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Access denied
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Leave type not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete('/:id',
  authenticateToken,
  [
    param('id').isUUID().withMessage('Invalid leave type ID')
  ],
  validateRequest,
  leaveTypeController.deleteLeaveType
)

export default router
