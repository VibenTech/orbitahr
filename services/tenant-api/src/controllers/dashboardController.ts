import type { Request, Response } from 'express';
import { DashboardService } from '../services/dashboardService';
import { sendResponse } from '../utils/response';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';

const dashboardService = new DashboardService();

export class DashboardController {
  getAdminDashboard = async (req: Request, res: Response): Promise<void> => {
    try {
      const data = await dashboardService.getAdminDashboard(getDb(req));
      sendResponse(res, 200, 'Admin dashboard data retrieved successfully', data);
    } catch (error) {
      logApiError(req, 'dashboard.admin', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  getHRDashboard = async (req: Request, res: Response): Promise<void> => {
    try {
      const data = await dashboardService.getHRDashboard(getDb(req));
      sendResponse(res, 200, 'HR dashboard data retrieved successfully', data);
    } catch (error) {
      logApiError(req, 'dashboard.hr', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  getManagerDashboard = async (req: Request, res: Response): Promise<void> => {
    try {
      const managerId = req.user?.userId;
      if (!managerId) { sendResponse(res, 400, 'Manager ID is required'); return; }
      const data = await dashboardService.getManagerDashboard(managerId, getDb(req));
      sendResponse(res, 200, 'Manager dashboard data retrieved successfully', data);
    } catch (error) {
      logApiError(req, 'dashboard.manager', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  getEmployeeDashboard = async (req: Request, res: Response): Promise<void> => {
    try {
      const employeeId = req.user?.userId;
      if (!employeeId) { sendResponse(res, 400, 'Employee ID is required'); return; }
      const data = await dashboardService.getEmployeeDashboard(employeeId, getDb(req));
      sendResponse(res, 200, 'Employee dashboard data retrieved successfully', data);
    } catch (error) {
      logApiError(req, 'dashboard.employee', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  getDashboard = async (req: Request, res: Response): Promise<void> => {
    try {
      const userRole = req.user?.role;
      const userId = req.user?.userId;
      const db = getDb(req);

      let data;
      switch (userRole) {
        case 'ADMIN': data = await dashboardService.getAdminDashboard(db); break;
        case 'HR': data = await dashboardService.getHRDashboard(db); break;
        case 'MANAGER': data = await dashboardService.getManagerDashboard(userId!, db); break;
        default: data = await dashboardService.getEmployeeDashboard(userId!, db); break;
      }

      sendResponse(res, 200, 'Dashboard data retrieved successfully', data);
    } catch (error) {
      logApiError(req, 'dashboard.unified', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };
}
