import { Router } from 'express';
import { DashboardController } from '../controllers/dashboardController';
import { 
  authenticateToken, 
  requireAdmin, 
  requireHR,
  requireManager,
  requireEmployee
} from '../middleware/auth';

/**
 * @swagger
 * tags:
 *   name: Dashboard
 *   description: Dashboard data endpoints for different user roles
 */

const router = Router();
const dashboardController = new DashboardController();

/**
 * @swagger
 * /api/dashboard:
 *   get:
 *     summary: Get role-based dashboard data
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Dashboard data retrieved successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     stats:
 *                       type: object
 *                       description: Role-specific statistics
 *                     recentActivities:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           action:
 *                             type: string
 *                           user:
 *                             type: string
 *                           time:
 *                             type: string
 *                           type:
 *                             type: string
 *                             enum: [success, warning, error, info]
 *       401:
 *         description: Unauthorized
 *       400:
 *         description: Bad request - missing required data
 */
router.get('/', authenticateToken, dashboardController.getDashboard);

/**
 * @swagger
 * /api/dashboard/admin:
 *   get:
 *     summary: Get admin dashboard data
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Admin dashboard data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Admin dashboard data retrieved successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     stats:
 *                       type: object
 *                       properties:
 *                         totalEmployees:
 *                           type: integer
 *                         todayAttendance:
 *                           type: integer
 *                         pendingRequests:
 *                           type: integer
 *                         activeProjects:
 *                           type: integer
 *                         totalDepartments:
 *                           type: integer
 *                         monthlyRevenue:
 *                           type: number
 *                         upcomingHolidays:
 *                           type: integer
 *                         systemAlerts:
 *                           type: integer
 *                     recentActivities:
 *                       type: array
 *                       items:
 *                         type: object
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Admin role required
 */
router.get('/admin', authenticateToken, requireAdmin, dashboardController.getAdminDashboard);

/**
 * @swagger
 * /api/dashboard/hr:
 *   get:
 *     summary: Get HR dashboard data
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: HR dashboard data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: HR dashboard data retrieved successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     stats:
 *                       type: object
 *                       properties:
 *                         totalEmployees:
 *                           type: integer
 *                         newHires:
 *                           type: integer
 *                         pendingLeaves:
 *                           type: integer
 *                         activeJobPostings:
 *                           type: integer
 *                         attendanceRate:
 *                           type: number
 *                         payrollProcessed:
 *                           type: number
 *                         upcomingReviews:
 *                           type: integer
 *                         departmentCount:
 *                           type: integer
 *                     recentActivities:
 *                       type: array
 *                       items:
 *                         type: object
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - HR role required
 */
router.get('/hr', authenticateToken, requireHR, dashboardController.getHRDashboard);

/**
 * @swagger
 * /api/dashboard/manager:
 *   get:
 *     summary: Get manager dashboard data
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Manager dashboard data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Manager dashboard data retrieved successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     stats:
 *                       type: object
 *                       properties:
 *                         teamSize:
 *                           type: integer
 *                         teamAttendance:
 *                           type: integer
 *                         teamProjects:
 *                           type: integer
 *                         pendingApprovals:
 *                           type: integer
 *                         teamProductivity:
 *                           type: number
 *                         overdueTasks:
 *                           type: integer
 *                         upcomingDeadlines:
 *                           type: integer
 *                         teamSatisfaction:
 *                           type: number
 *                     recentActivities:
 *                       type: array
 *                       items:
 *                         type: object
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Manager role required
 */
router.get('/manager', authenticateToken, requireManager, dashboardController.getManagerDashboard);

/**
 * @swagger
 * /api/dashboard/employee:
 *   get:
 *     summary: Get employee dashboard data
 *     tags: [Dashboard]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Employee dashboard data retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Employee dashboard data retrieved successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     stats:
 *                       type: object
 *                       properties:
 *                         hoursThisWeek:
 *                           type: number
 *                         attendanceRate:
 *                           type: number
 *                         activeProjects:
 *                           type: integer
 *                         leaveBalance:
 *                           type: integer
 *                         pendingTasks:
 *                           type: integer
 *                         completedTasks:
 *                           type: integer
 *                         upcomingDeadlines:
 *                           type: integer
 *                         performanceScore:
 *                           type: number
 *                     recentActivities:
 *                       type: array
 *                       items:
 *                         type: object
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - Employee role required
 */
router.get('/employee', authenticateToken, requireEmployee, dashboardController.getEmployeeDashboard);

export default router;
