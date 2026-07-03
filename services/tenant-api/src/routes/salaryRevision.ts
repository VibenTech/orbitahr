import { Router } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import {
  createRevision,
  getAllRevisions,
  getRevisionsForUser,
} from '../controllers/salaryRevisionController';

const router = Router();

// All salary revision endpoints require authentication and dynamic permissions
router.get('/', authenticateToken, requirePermission('payroll:view_all'), getAllRevisions);
router.get('/:userId', authenticateToken, requirePermission('payroll:view_all'), getRevisionsForUser);
router.post('/', authenticateToken, requirePermission('payroll:edit'), createRevision);

export default router;
