// Backward-compat alias — /api/managers delegates to the same handler as /api/employees/managers.
// Managers are User records with role MANAGER/HR/ADMIN; there is no dedicated Manager model.
import { Router } from 'express';
import { EmployeeController } from '../controllers/employeeController';
import { authenticateToken } from '../middleware/auth';

const router = Router();
const employeeController = new EmployeeController();

/**
 * @swagger
 * tags:
 *   name: Managers
 *   description: Convenience alias for /api/employees/managers
 */

/**
 * @swagger
 * /api/managers:
 *   get:
 *     summary: List users who can act as managers (ADMIN, HR, MANAGER roles)
 *     tags: [Managers]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Managers retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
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
 *                       department:
 *                         type: object
 *       401:
 *         description: Unauthorized
 */
router.get('/', authenticateToken, employeeController.getManagers);

export default router;
