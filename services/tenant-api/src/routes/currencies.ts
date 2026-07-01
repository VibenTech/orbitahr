import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { currencyController } from '../controllers/currencyController';
import { authenticateToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();


router.get(
  '/',
  authenticateToken,
  query('enabled').optional().isBoolean(),
  validateRequest,
  currencyController.getCurrencies,
);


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
