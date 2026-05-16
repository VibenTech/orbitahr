import { Router } from 'express';
import { authenticateToken, requireAdmin, requireHR } from '../middleware/auth';
import {
  createAction,
  deleteAction,
  getAction,
  listActions,
  updateAction,
} from '../controllers/disciplinaryController';

const router = Router();

// GET /api/disciplinary?userId=&status=&type= — ADMIN, HR
router.get('/', authenticateToken, requireHR, listActions);

// GET /api/disciplinary/:id — ADMIN, HR
router.get('/:id', authenticateToken, requireHR, getAction);

// POST /api/disciplinary — ADMIN, HR
router.post('/', authenticateToken, requireHR, createAction);

// PUT /api/disciplinary/:id — ADMIN, HR
router.put('/:id', authenticateToken, requireHR, updateAction);

// DELETE /api/disciplinary/:id — ADMIN only
router.delete('/:id', authenticateToken, requireAdmin, deleteAction);

export default router;
