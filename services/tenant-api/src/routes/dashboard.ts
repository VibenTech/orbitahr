import { Router } from 'express';
import { DashboardController } from '../controllers/dashboardController';
import { 
  authenticateToken, 
  requirePermission,
} from '../middleware/auth';



const router = Router();
const dashboardController = new DashboardController();


router.get('/', authenticateToken, dashboardController.getDashboard);


router.get('/admin', authenticateToken, requirePermission('settings:view'), dashboardController.getAdminDashboard);


router.get('/hr', authenticateToken, requirePermission('employees:create'), dashboardController.getHRDashboard);


router.get('/manager', authenticateToken, requirePermission('team:view'), dashboardController.getManagerDashboard);


router.get('/employee', authenticateToken, requirePermission('workspace:member'), dashboardController.getEmployeeDashboard);

export default router;
