import { getDb } from '../utils/getDb';
import type{ Request, Response } from 'express';
import { PayrollService } from '../services/payrollService';
import { auditService } from '../services/auditService';
import { successResponse, errorResponse } from '../utils/response';
import { generatePayslipPdfBuffer } from '../services/payslipPdfService';

const payrollService = new PayrollService();

export class PayrollController {
  async createPayroll(req: Request, res: Response) {
    try {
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
      }, getDb(req));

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
      const currentUserId = req.user?.userId;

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
        parseInt(page as string),
        parseInt(limit as string),
        getDb(req)
      );

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message, result.pagination));
    } catch (error) {
      console.error('Error in getPayrolls:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async getPayrollById(req: Request, res: Response) {
    try {
      const id = req.params['id'] as string;
      const userRole = req.user?.role;
      const currentUserId = req.user?.userId;

      if (!id) {
        return res.status(400).json(errorResponse('ID is required'));
      }

      const result = await payrollService.getPayrollById(id, getDb(req));

      if (!result.success) {
        return res.status(404).json(errorResponse(result.message));
      }

      // Role-based access control
      if (userRole === 'EMPLOYEE' && result.data.userId !== currentUserId) {
        return res.status(403).json(errorResponse('Access denied'));
      }

      if (userRole === 'MANAGER') {
        const employee = await payrollService.getPayrollById(id, getDb(req));
        if (!employee.success || employee.data?.user?.managerId !== currentUserId) {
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
      const id = req.params['id'] as string;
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

      const db = getDb(req);
      const result = await payrollService.updatePayroll(
        id,
        { baseSalary, allowances, deductions, overtime, bonus, status },
        db,
      );

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      const auditAction = status === 'PROCESSED' || status === 'PAID' ? 'PAYROLL_PROCESS' : 'PAYROLL_UPDATE';
      auditService.log(db, auditService.fromReq(req), auditAction, 'Payroll', id, null, { status }).catch((err) => console.warn('[audit] log failed:', err));

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in updatePayroll:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async deletePayroll(req: Request, res: Response) {
    try {
      const id = req.params['id'] as string;
      const userRole = req.user?.role;

      // Only HR and Admin can delete payrolls
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can delete payrolls'));
      }
      if (!id) {
        return res.status(400).json(errorResponse('ID is required'));
      }

      const result = await payrollService.deletePayroll(id, getDb(req));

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
      const userRole = req.user?.role;

      // Only HR and Admin can view payroll statistics
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can view payroll statistics'));
      }

      const { year } = req.query;

      const result = await payrollService.getPayrollStats(getDb(req), year ? parseInt(year as string) : undefined);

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
      const userRole = req.user?.role;

      // Only HR and Admin can process payrolls
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can process payrolls'));
      }

      const { payrollIds } = req.body;

      if (!Array.isArray(payrollIds) || payrollIds.length === 0) {
        return res.status(400).json(errorResponse('Payroll IDs array is required'));
      }

      const result = await payrollService.bulkProcessPayrolls(payrollIds, getDb(req));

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
      const userRole = req.user?.role;

      // Only HR and Admin can mark payrolls as paid
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can mark payrolls as paid'));
      }

      const { payrollIds } = req.body;

      if (!Array.isArray(payrollIds) || payrollIds.length === 0) {
        return res.status(400).json(errorResponse('Payroll IDs array is required'));
      }

      const result = await payrollService.bulkPayPayrolls(payrollIds, getDb(req));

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
      const userRole = req.user?.role;

      // Only HR and Admin can send payroll emails
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can send payroll emails'));
      }

      const id = req.params['id'] as string;
      if (!id) {
        return res.status(400).json(errorResponse('ID is required'));
      }

      const result = await payrollService.sendPayrollEmail(id, getDb(req));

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
      const userRole = req.user?.role;

      // Only HR and Admin can generate payrolls
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can generate payrolls'));
      }

      const result = await payrollService.generatePayrollsForCompany(getDb(req));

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
      const userRole = req.user?.role;

      // Only HR and Admin can process payrolls
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can process payrolls'));
      }

      const result = await payrollService.processPayrollsForCompany(getDb(req));

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in processPayrolls:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async downloadPayslip(req: Request, res: Response) {
    try {
      const id = req.params['id'] as string;
      const userRole = req.user?.role;
      const currentUserId = req.user?.userId;

      const result = await payrollService.getPayrollById(id, getDb(req));
      if (!result.success) {
        return res.status(404).json(errorResponse(result.message));
      }

      const payroll = result.data;

      if (userRole === 'EMPLOYEE' && payroll.userId !== currentUserId) {
        return res.status(403).json(errorResponse('Access denied'));
      }
      if (userRole === 'MANAGER' && payroll.user?.managerId !== currentUserId) {
        return res.status(403).json(errorResponse('Access denied'));
      }

      const db = getDb(req);
      const settings = await (db as any).payrollSettings.findFirst();
      const currency: string = settings?.currency ?? 'USD';

      const pdf = await generatePayslipPdfBuffer({
        employeeName: `${payroll.user?.firstName ?? ''} ${payroll.user?.lastName ?? ''}`.trim(),
        email: payroll.user?.email ?? '',
        department: payroll.user?.department?.name ?? null,
        position: payroll.user?.position?.title ?? null,
        month: payroll.month,
        year: payroll.year,
        baseSalary: payroll.baseSalary,
        allowances: payroll.allowances ?? 0,
        deductions: payroll.deductions ?? 0,
        netSalary: payroll.netSalary,
        status: payroll.status,
        payDate: payroll.payDate ? new Date(payroll.payDate) : null,
        currency,
      });

      const monthName = new Date(payroll.year, payroll.month - 1).toLocaleString('default', { month: 'long' });
      const filename = `payslip-${monthName}-${payroll.year}.pdf`;

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', pdf.length);
      return res.send(pdf);
    } catch (error) {
      console.error('Error in downloadPayslip:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }
}
