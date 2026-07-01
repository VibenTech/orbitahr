import { Router } from 'express';
import { DashboardController } from '../controllers/dashboardController';
import { 
  authenticateToken, 
  requireAdmin, 
  requireHR,
  requireManager,
  requireEmployee
} from '../middleware/auth';



const router = Router();
const dashboardController = new DashboardController();


router.get('/', authenticateToken, dashboardController.getDashboard);


router.get('/admin', authenticateToken, requireAdmin, dashboardController.getAdminDashboard);


router.get('/hr', authenticateToken, requireHR, dashboardController.getHRDashboard);


router.get('/manager', authenticateToken, requireManager, dashboardController.getManagerDashboard);


router.get('/employee', authenticateToken, requireEmployee, dashboardController.getEmployeeDashboard);

export default router;
