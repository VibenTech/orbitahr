import { Router } from 'express';
import { analyticsController } from '../controllers/analyticsController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();

router.use(authenticateToken);

router.get('/summary', requirePermission('analytics:view'), analyticsController.summary);
router.get('/export', requirePermission('analytics:export'), analyticsController.exportReport);

export default router;
