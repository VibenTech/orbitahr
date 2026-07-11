import { Router } from 'express';
import { teamController } from '../controllers/teamController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();

router.use(authenticateToken);

router.get('/members', requirePermission('settings:view'), teamController.listMembers);

export default router;
