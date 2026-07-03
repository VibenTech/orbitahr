import { Router } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import {
  createAction,
  deleteAction,
  getAction,
  listActions,
  updateAction,
} from '../controllers/disciplinaryController';

const router = Router();

// GET /api/disciplinary?userId=&status=&type= — ADMIN, HR
router.get('/', authenticateToken, requirePermission('disciplinary:view'), listActions);

// GET /api/disciplinary/:id — ADMIN, HR
router.get(
  '/:id',
  authenticateToken,
  requirePermission('disciplinary:view'),
  param('id').isUUID().withMessage('Invalid disciplinary action ID'),
  validateRequest,
  getAction,
);

// POST /api/disciplinary — ADMIN, HR
router.post(
  '/',
  authenticateToken,
  requirePermission('disciplinary:create'),
  body('userId').notEmpty().withMessage('userId is required'),
  body('type').notEmpty().withMessage('type is required'),
  body('severity').notEmpty().withMessage('severity is required'),
  body('description').notEmpty().withMessage('description is required'),
  validateRequest,
  createAction,
);

// PUT /api/disciplinary/:id — ADMIN, HR
router.put(
  '/:id',
  authenticateToken,
  requirePermission('disciplinary:edit'),
  param('id').isUUID().withMessage('Invalid disciplinary action ID'),
  body('type').optional().notEmpty().withMessage('type must not be empty'),
  body('severity').optional().notEmpty().withMessage('severity must not be empty'),
  body('description').optional().notEmpty().withMessage('description must not be empty'),
  body('status').optional().notEmpty().withMessage('status must not be empty'),
  validateRequest,
  updateAction,
);

// DELETE /api/disciplinary/:id — ADMIN only
router.delete(
  '/:id',
  authenticateToken,
  requirePermission('disciplinary:delete'),
  param('id').isUUID().withMessage('Invalid disciplinary action ID'),
  validateRequest,
  deleteAction,
);

export default router;
