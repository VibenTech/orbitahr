import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { currencyController } from '../controllers/currencyController';
import { authenticateToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();

/**
 * @swagger
 * /api/currencies:
 *   get:
 *     summary: List the tenant's currencies
 *     tags: [Currencies]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: enabled
 *         schema:
 *           type: boolean
 *         description: When true, returns only currencies enabled for the company
 *     responses:
 *       200:
 *         description: List of currencies
 */
router.get(
  '/',
  authenticateToken,
  query('enabled').optional().isBoolean(),
  validateRequest,
  currencyController.getCurrencies,
);

/**
 * @swagger
 * /api/currencies/{id}:
 *   patch:
 *     summary: Enable/disable a currency or set it as the company default (ADMIN only)
 *     tags: [Currencies]
 *     security:
 *       - bearerAuth: []
 */
router.patch(
  '/:id',
  authenticateToken,
  param('id').isUUID().withMessage('Valid currency id is required'),
  body('isEnabled').optional().isBoolean().withMessage('isEnabled must be a boolean'),
  body('isDefault').optional().isBoolean().withMessage('isDefault must be a boolean'),
  validateRequest,
  currencyController.updateCurrency,
);

export default router;
