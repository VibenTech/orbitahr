import { getDb } from '../utils/getDb';
import type{ Request, Response } from 'express';
import { PayrollService } from '../services/payrollService';
import { successResponse, errorResponse } from '../utils/response';

const payrollService = new PayrollService();

export class PayrollController {
  async createPayroll(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const {
        userId,
        month,
        year,
        baseSalary,
        allowances,
        deductions,
        overtime,
        bonus
      } = req.body;

      const result = await payrollService.createPayroll({
        userId,
        month,
        year,
        baseSalary,
        allowances,
        deductions,
        overtime,
        bonus
      }, companyId);

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(201).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in createPayroll:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async getPayrolls(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const {
        userId,
        month,
        year,
        status,
        departmentId,
        managerId,
        page = 1,
        limit = 10
      } = req.query;

      // Role-based access control
      const userRole = req.user?.role;
      const currentUserId = req.user?.id;

      let filters: any = {
        month: month ? parseInt(month as string) : undefined,
        year: year ? parseInt(year as string) : undefined,
        status: status as string,
        departmentId: departmentId as string,
        managerId: managerId as string
      };

      // Managers can only see their team's payroll
      if (userRole === 'MANAGER') {
        filters.managerId = currentUserId;
      }
      // Employees can only see their own payroll
      else if (userRole === 'EMPLOYEE') {
        filters.userId = currentUserId;
      }
      // HR and Admin can see all payrolls
      else if (userRole === 'HR' || userRole === 'ADMIN') {
        // If userId is specified, use it; otherwise show all
        if (userId) {
          filters.userId = userId as string;
        }
      }

      const result = await payrollService.getPayrolls(
        filters,
        companyId,
        parseInt(page as string),
        parseInt(limit as string)
      );

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in getPayrolls:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async getPayrollById(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const { id } = req.params;
      const userRole = req.user?.role;
      const currentUserId = req.user?.id;

      if (!id) {
        return res.status(400).json(errorResponse('ID is required'));
      }

      const result = await payrollService.getPayrollById(id, companyId);

      if (!result.success) {
        return res.status(404).json(errorResponse(result.message));
      }

      // Role-based access control
      if (userRole === 'EMPLOYEE' && result.data.userId !== currentUserId) {
        return res.status(403).json(errorResponse('Access denied'));
      }

      if (userRole === 'MANAGER') {
        // Check if the employee is under this manager
        const employee = await payrollService.getPayrollById(id, companyId);
        if (!employee.success || employee.data.user.managerId !== currentUserId) {
          return res.status(403).json(errorResponse('Access denied'));
        }
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in getPayrollById:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async updatePayroll(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const { id } = req.params;
      const userRole = req.user?.role;

      // Only HR and Admin can update payrolls
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can update payrolls'));
      }

      const {
        baseSalary,
        allowances,
        deductions,
        overtime,
        bonus,
        status
      } = req.body;

      if (!id) {
        return res.status(400).json(errorResponse('ID is required'));
      }

      const result = await payrollService.updatePayroll(
        id,
        {
          baseSalary,
          allowances,
          deductions,
          overtime,
          bonus,
          status
        },
        companyId
      );

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in updatePayroll:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async deletePayroll(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const { id } = req.params;
      const userRole = req.user?.role;

      // Only HR and Admin can delete payrolls
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can delete payrolls'));
      }
      if (!id) {
        return res.status(400).json(errorResponse('ID is required'));
      }

      const result = await payrollService.deletePayroll(id, companyId);

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(null, result.message));
    } catch (error) {
      console.error('Error in deletePayroll:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async getPayrollStats(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const userRole = req.user?.role;

      // Only HR and Admin can view payroll statistics
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can view payroll statistics'));
      }

      const { year } = req.query;

      const result = await payrollService.getPayrollStats(
        companyId,
        year ? parseInt(year as string) : undefined
      );

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in getPayrollStats:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async bulkProcessPayrolls(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const userRole = req.user?.role;

      // Only HR and Admin can process payrolls
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can process payrolls'));
      }

      const { payrollIds } = req.body;

      if (!Array.isArray(payrollIds) || payrollIds.length === 0) {
        return res.status(400).json(errorResponse('Payroll IDs array is required'));
      }

      const result = await payrollService.bulkProcessPayrolls(payrollIds, companyId);

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in bulkProcessPayrolls:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async bulkPayPayrolls(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const userRole = req.user?.role;

      // Only HR and Admin can mark payrolls as paid
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can mark payrolls as paid'));
      }

      const { payrollIds } = req.body;

      if (!Array.isArray(payrollIds) || payrollIds.length === 0) {
        return res.status(400).json(errorResponse('Payroll IDs array is required'));
      }

      const result = await payrollService.bulkPayPayrolls(payrollIds, companyId);

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in bulkPayPayrolls:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async sendPayrollEmail(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const userRole = req.user?.role;

      // Only HR and Admin can send payroll emails
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can send payroll emails'));
      }

      const { id } = req.params;
      if (!id) {
        return res.status(400).json(errorResponse('ID is required'));
      }

      const result = await payrollService.sendPayrollEmail(id, companyId);

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in sendPayrollEmail:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async generatePayrolls(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const userRole = req.user?.role;

      // Only HR and Admin can generate payrolls
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can generate payrolls'));
      }

      const result = await payrollService.generatePayrollsForCompany(companyId);

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in generatePayrolls:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async processPayrolls(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const userRole = req.user?.role;

      // Only HR and Admin can process payrolls
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can process payrolls'));
      }

      const result = await payrollService.processPayrollsForCompany(companyId);

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in processPayrolls:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }
}
