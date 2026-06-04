import { Router } from 'express';
import { body, param } from 'express-validator';
import { PositionController } from '../controllers/positionController';
import { authenticateToken, requireAdmin } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const positionController = new PositionController();

// Validation middleware
const nullableId = (value: unknown) => {
  if (value === null || value === undefined || value === '') return true;
  if (typeof value === 'string' && value.length > 0) return true;
  throw new Error('Must be a valid ID or null');
};

const validateCreatePosition = [
  body('title').notEmpty().trim().isLength({ min: 1, max: 100 }).withMessage('Position title is required and must be less than 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('departmentId').optional().custom(nullableId),
  body('roleId').optional().custom(nullableId),
  body('permissionIds').optional().isArray().withMessage('permissionIds must be an array'),
  body('permissionGroupIds').optional().isArray().withMessage('permissionGroupIds must be an array'),
  validateRequest
];

const validateUpdatePosition = [
  body('title').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Position title must be less than 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('departmentId').optional().custom(nullableId),
  body('roleId').optional().custom(nullableId),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  body('permissionIds').optional().isArray().withMessage('permissionIds must be an array'),
  body('permissionGroupIds').optional().isArray().withMessage('permissionGroupIds must be an array'),
  validateRequest
];

const validatePositionId = [
  param('id').isLength({ min: 1 }).withMessage('Valid position ID is required'),
  validateRequest
];

/**
 * @swagger
 * tags:
 *   name: Positions
 *   description: Position management endpoints
 */

/**
 * @swagger
 * /api/positions:
 *   get:
 *     summary: Get all positions
 *     tags: [Positions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *         description: Number of positions per page
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search term for position title or description
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Filter by active status
 *       - in: query
 *         name: departmentId
 *         schema:
 *           type: string
 *         description: Filter by department ID
 *     responses:
 *       200:
 *         description: Positions retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       title:
 *                         type: string
 *                       description:
 *                         type: string
 *                       departmentId:
 *                         type: string
 *                       isActive:
 *                         type: boolean
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *                       department:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           name:
 *                             type: string
 *                       _count:
 *                         type: object
 *                         properties:
 *                           users:
 *                             type: number
 *                 pagination:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: number
 *                     limit:
 *                       type: number
 *                     total:
 *                       type: number
 *                     totalPages:
 *                       type: number
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.get('/', authenticateToken, positionController.getPositions);

/**
 * @swagger
 * /api/positions/{id}:
 *   get:
 *     summary: Get position by ID
 *     tags: [Positions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Position ID
 *     responses:
 *       200:
 *         description: Position retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     title:
 *                       type: string
 *                     description:
 *                       type: string
 *                     departmentId:
 *                       type: string
 *                     isActive:
 *                       type: boolean
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                     department:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         name:
 *                           type: string
 *                     users:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           firstName:
 *                             type: string
 *                           lastName:
 *                             type: string
 *                           email:
 *                             type: string
 *                           role:
 *                             type: string
 *                           isActive:
 *                             type: boolean
 *                     _count:
 *                       type: object
 *                       properties:
 *                         users:
 *                           type: number
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Position not found
 *       500:
 *         description: Internal server error
 */
router.get('/:id', authenticateToken, validatePositionId, positionController.getPositionById);

/**
 * @swagger
 * /api/positions:
 *   post:
 *     summary: Create a new position
 *     tags: [Positions]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *             properties:
 *               title:
 *                 type: string
 *                 description: Position title
 *               description:
 *                 type: string
 *                 description: Position description
 *               departmentId:
 *                 type: string
 *                 description: Department ID (optional)
 *     responses:
 *       201:
 *         description: Position created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     title:
 *                       type: string
 *                     description:
 *                       type: string
 *                     departmentId:
 *                       type: string
 *                     isActive:
 *                       type: boolean
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                     department:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         name:
 *                           type: string
 *                     _count:
 *                       type: object
 *                       properties:
 *                         users:
 *                           type: number
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 *       500:
 *         description: Internal server error
 */
router.post('/', authenticateToken, requireAdmin, validateCreatePosition, positionController.createPosition);

/**
 * @swagger
 * /api/positions/{id}:
 *   put:
 *     summary: Update position
 *     tags: [Positions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Position ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 description: Position title
 *               description:
 *                 type: string
 *                 description: Position description
 *               departmentId:
 *                 type: string
 *                 description: Department ID (optional)
 *               isActive:
 *                 type: boolean
 *                 description: Active status
 *     responses:
 *       200:
 *         description: Position updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     title:
 *                       type: string
 *                     description:
 *                       type: string
 *                     departmentId:
 *                       type: string
 *                     isActive:
 *                       type: boolean
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                     department:
 *                       type: object
 *                       properties:
 *                         id:
 *                           type: string
 *                         name:
 *                           type: string
 *                     _count:
 *                       type: object
 *                       properties:
 *                         users:
 *                           type: number
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Position not found
 *       500:
 *         description: Internal server error
 */
router.put('/:id', authenticateToken, requireAdmin, validatePositionId, validateUpdatePosition, positionController.updatePosition);

/**
 * @swagger
 * /api/positions/{id}:
 *   delete:
 *     summary: Delete position
 *     tags: [Positions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Position ID
 *     responses:
 *       200:
 *         description: Position deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       400:
 *         description: Bad request
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Position not found
 *       500:
 *         description: Internal server error
 */
router.delete('/:id', authenticateToken, requireAdmin, validatePositionId, positionController.deletePosition);

export default router;
