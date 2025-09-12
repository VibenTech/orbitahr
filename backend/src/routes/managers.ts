import { Router } from 'express';
import { SettingsController } from '../controllers/settingsController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const settingsController = new SettingsController();

/**
 * @swagger
 * tags:
 *   name: Managers
 *   description: Manager management endpoints
 */

/**
 * @swagger
 * /api/managers:
 *   get:
 *     summary: Get all department managers
 *     tags: [Managers]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Department managers retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Department managers retrieved successfully
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       firstName:
 *                         type: string
 *                       lastName:
 *                         type: string
 *                       email:
 *                         type: string
 *                       role:
 *                         type: string
 *                       position:
 *                         type: string
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/', authenticateToken, settingsController.getDepartmentManagers);

export default router;
