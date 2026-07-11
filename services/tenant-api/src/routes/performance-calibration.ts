import { Router } from 'express';
import performanceCalibrationController from '../controllers/performanceCalibrationController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = performanceCalibrationController;

router.use(authenticateToken);

router.get('/', requirePermission('performance:view'), controller.getBoard.bind(controller));
router.patch('/:employeeId', requirePermission('performance:edit'), controller.setRating.bind(controller));

export default router;
