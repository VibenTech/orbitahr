import { Router } from 'express';
import type { RequestHandler } from 'express';
import { requireFeature } from '@orbitahr/shared-middleware';
import { AnalyticsController } from '../controllers/analyticsController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const ctrl = new AnalyticsController();

router.use(authenticateToken);
router.use(requireFeature('analytics') as unknown as RequestHandler);
router.use(requirePermission('employees:view_details') as unknown as RequestHandler);

router.get('/summary', ctrl.summary.bind(ctrl));
router.get('/workforce', ctrl.workforceUtilization.bind(ctrl));
router.get('/export', ctrl.exportReport.bind(ctrl));

export default router;
