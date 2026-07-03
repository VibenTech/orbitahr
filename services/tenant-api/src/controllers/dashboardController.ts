import type { Request, Response } from 'express';
import { DashboardService } from '../services/dashboardService';
import { sendResponse } from '../utils/response';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { hasPermission } from '../utils/hasPermission';

const dashboardService = new DashboardService();

export class DashboardController {
  getAdminDashboard = async (req: Request, res: Response): Promise<void> => {
    try {
      const data = await dashboardService.getAdminDashboard(req.user!, getDb(req));
      sendResponse(res, 200, 'Admin dashboard data retrieved successfully', data);
    } catch (error) {
      logApiError(req, 'dashboard.admin', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  getHRDashboard = async (req: Request, res: Response): Promise<void> => {
    try {
      const data = await dashboardService.getHRDashboard(req.user!, getDb(req));
      sendResponse(res, 200, 'HR dashboard data retrieved successfully', data);
    } catch (error) {
      logApiError(req, 'dashboard.hr', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  getManagerDashboard = async (req: Request, res: Response): Promise<void> => {
    try {
      const caller = req.user;
      if (!caller?.userId) { sendResponse(res, 400, 'Manager ID is required'); return; }
      const data = await dashboardService.getManagerDashboard(caller, getDb(req));
      sendResponse(res, 200, 'Manager dashboard data retrieved successfully', data);
    } catch (error) {
      logApiError(req, 'dashboard.manager', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  getEmployeeDashboard = async (req: Request, res: Response): Promise<void> => {
    try {
      const caller = req.user;
      if (!caller?.userId) { sendResponse(res, 400, 'Employee ID is required'); return; }
      const data = await dashboardService.getEmployeeDashboard(caller, getDb(req));
      sendResponse(res, 200, 'Employee dashboard data retrieved successfully', data);
    } catch (error) {
      logApiError(req, 'dashboard.employee', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  getDashboard = async (req: Request, res: Response): Promise<void> => {
    try {
      let data;
      const caller = req.user!;
      const db = getDb(req);
      if (hasPermission(caller, 'settings:view') || caller.isSuperAdmin) {
        data = await dashboardService.getAdminDashboard(caller, db);
      } else if (hasPermission(caller, 'employees:view')) {
        data = await dashboardService.getHRDashboard(caller, db);
      } else if (hasPermission(caller, 'leave:view_team') || hasPermission(caller, 'attendance:view_team')) {
        data = await dashboardService.getManagerDashboard(caller, db);
      } else {
        data = await dashboardService.getEmployeeDashboard(caller, db);
      }

      sendResponse(res, 200, 'Dashboard data retrieved successfully', data);
    } catch (error) {
      logApiError(req, 'dashboard.unified', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };
}
