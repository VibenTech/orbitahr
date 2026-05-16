import { Router } from 'express';
import { authenticateToken, requireHR } from '../middleware/auth';
import {
  createRevision,
  getAllRevisions,
  getRevisionsForUser,
} from '../controllers/salaryRevisionController';

const router = Router();

// All salary revision endpoints require authentication and at least ADMIN or HR role
router.get('/', authenticateToken, requireHR, getAllRevisions);
router.get('/:userId', authenticateToken, requireHR, getRevisionsForUser);
router.post('/', authenticateToken, requireHR, createRevision);

export default router;
