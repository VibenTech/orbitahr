import { getDb } from '../utils/getDb';
import type { Request, Response } from 'express';
import { DashboardService } from '../services/dashboardService';
import { sendResponse } from '../utils/response';

export class DashboardController {
  private dashboardService: DashboardService;

  constructor() {
    this.dashboardService = new DashboardService();
  }

  // Get admin dashboard data
  public getAdminDashboard = async (req: Request, res: Response) => {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return sendResponse(res, 400, 'Company ID is required');
      }

      const dashboardData = await this.dashboardService.getAdminDashboard(companyId);
      sendResponse(res, 200, 'Admin dashboard data retrieved successfully', dashboardData);
    } catch (error) {
      console.error('Error getting admin dashboard:', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  // Get HR dashboard data
  public getHRDashboard = async (req: Request, res: Response) => {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return sendResponse(res, 400, 'Company ID is required');
      }

      const dashboardData = await this.dashboardService.getHRDashboard(companyId);
      sendResponse(res, 200, 'HR dashboard data retrieved successfully', dashboardData);
    } catch (error) {
      console.error('Error getting HR dashboard:', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  // Get manager dashboard data
  public getManagerDashboard = async (req: Request, res: Response) => {
    try {
      const managerId = req.user?.id;
      const companyId = req.user?.companyId;
      
      if (!managerId || !companyId) {
        return sendResponse(res, 400, 'Manager ID and Company ID are required');
      }

      const dashboardData = await this.dashboardService.getManagerDashboard(managerId, companyId);
      sendResponse(res, 200, 'Manager dashboard data retrieved successfully', dashboardData);
    } catch (error) {
      console.error('Error getting manager dashboard:', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  // Get employee dashboard data
  public getEmployeeDashboard = async (req: Request, res: Response) => {
    try {
      const employeeId = req.user?.id;
      const companyId = req.user?.companyId;
      
      if (!employeeId || !companyId) {
        return sendResponse(res, 400, 'Employee ID and Company ID are required');
      }

      const dashboardData = await this.dashboardService.getEmployeeDashboard(employeeId, companyId);
      sendResponse(res, 200, 'Employee dashboard data retrieved successfully', dashboardData);
    } catch (error) {
      console.error('Error getting employee dashboard:', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };

  // Get role-based dashboard data (unified endpoint)
  public getDashboard = async (req: Request, res: Response) => {
    try {
      const userRole = req.user?.role;
      const userId = req.user?.id;
      const companyId = req.user?.companyId;

      if (!userRole || !userId || !companyId) {
        return sendResponse(res, 400, 'User role, ID, and Company ID are required');
      }

      let dashboardData;

      switch (userRole) {
        case 'ADMIN':
          dashboardData = await this.dashboardService.getAdminDashboard(companyId);
          break;
        case 'HR':
          dashboardData = await this.dashboardService.getHRDashboard(companyId);
          break;
        case 'MANAGER':
          dashboardData = await this.dashboardService.getManagerDashboard(userId, companyId);
          break;
        case 'EMPLOYEE':
          dashboardData = await this.dashboardService.getEmployeeDashboard(userId, companyId);
          break;
        default:
          // Default to employee dashboard
          dashboardData = await this.dashboardService.getEmployeeDashboard(userId, companyId);
      }

      sendResponse(res, 200, 'Dashboard data retrieved successfully', dashboardData);
    } catch (error) {
      console.error('Error getting dashboard data:', error);
      sendResponse(res, 500, 'Internal server error');
    }
  };
}
