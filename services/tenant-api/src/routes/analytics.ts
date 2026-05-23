import { Router } from 'express';
import type { RequestHandler } from 'express';
import { requireFeature } from '@worksyncpro/shared-middleware';
import { AnalyticsController } from '../controllers/analyticsController';
import { authenticateToken, requireHR } from '../middleware/auth';

const router = Router();
const ctrl = new AnalyticsController();

router.use(authenticateToken);
router.use(requireFeature('analytics') as unknown as RequestHandler);
router.use(requireHR as unknown as RequestHandler);

router.get('/summary', ctrl.summary.bind(ctrl));
router.get('/workforce', ctrl.workforceUtilization.bind(ctrl));
router.get('/export', ctrl.exportReport.bind(ctrl));

export default router;
