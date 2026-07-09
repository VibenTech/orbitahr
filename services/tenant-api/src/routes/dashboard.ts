import { Router } from 'express';
import { DashboardController } from '../controllers/dashboardController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const dashboardController = new DashboardController();

// Panel data for the dashboard — any authenticated user with dashboard access.
router.get('/summary', authenticateToken, requirePermission('dashboard:view'), dashboardController.getSummary);

// Panel layout for the current user's role.
router.get('/panels', authenticateToken, dashboardController.getMyPanels);

// Per-role panel administration (settings → configure panels).
router.get('/panels/:roleId', authenticateToken, requirePermission('settings:view'), dashboardController.getRolePanels);
router.put('/panels/:roleId', authenticateToken, requirePermission('settings:edit'), dashboardController.saveRolePanels);

export default router;
