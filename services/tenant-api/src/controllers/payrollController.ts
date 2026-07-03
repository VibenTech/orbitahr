import { getDb } from '../utils/getDb';
import type{ Request, Response } from 'express';
import { PayrollService } from '../services/payrollService';
import { auditService } from '../services/auditService';
import { successResponse, errorResponse } from '../utils/response';
import { generatePayslipPdfBuffer } from '../services/payslipPdfService';
import { logApiError } from '../lib/logger';
import { hasPermission } from '../utils/hasPermission';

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
      logApiError(req, 'payroll.createPayroll', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  }

  async getPayrolls(req: Request, res: Response) {
    try {
      if (!req.user?.userId || !req.user?.role) {
        return res.status(401).json(errorResponse('Authentication required', undefined, req));
      }

      const {
        userId,
        month,
        year,
        status,
        departmentId,
        managerId,
        page,
        limit
      } = req.query;

      // Safe integer parsers
      const parseSafeInt = (val: any): number | undefined => {
        if (val === undefined || val === null || String(val).trim() === '') return undefined;
        const parsed = parseInt(String(val));
        return isNaN(parsed) ? undefined : parsed;
      };

      // Filter sanitization to handle 'all', 'undefined', 'null', or empty strings as no-filter (undefined)
      const sanitizeFilterString = (val: any): string | undefined => {
        if (val === undefined || val === null) return undefined;
        const s = String(val).trim();
        if (s === '' || s === 'all' || s === 'undefined' || s === 'null') {
          return undefined;
        }
        return s;
      };

      // Safe pagination fallback
      const parsedPage = parseSafeInt(page);
      const parsedLimit = parseSafeInt(limit);
      const safePage = parsedPage !== undefined && parsedPage > 0 ? parsedPage : 1;
      const safeLimit = parsedLimit !== undefined && parsedLimit > 0 ? parsedLimit : 10;

      // Role-based access control
      const userRole = req.user?.role;
      const currentUserId = req.user?.userId;

      let filters: any = {
        month: parseSafeInt(month),
        year: parseSafeInt(year),
        status: sanitizeFilterString(status),
        departmentId: sanitizeFilterString(departmentId),
        managerId: sanitizeFilterString(managerId)
      };

      // Managers can only see their team's payroll
      if (userRole === 'MANAGER') {
        filters.managerId = currentUserId;
        delete filters.departmentId;
      }
      // Employees can only see their own payroll
      else if (userRole === 'EMPLOYEE') {
        filters.userId = currentUserId;
      }
      // HR and Admin can see all payrolls
      else if (userRole === 'HR' || userRole === 'ADMIN') {
        const sanitizedUserId = sanitizeFilterString(userId);
        if (sanitizedUserId) {
          filters.userId = sanitizedUserId;
        }
      }

      const result = await payrollService.getPayrolls(
        filters,
        safePage,
        safeLimit,
        getDb(req)
      );

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message, result.pagination));
    } catch (error) {
      logApiError(req, 'payroll.getPayrolls', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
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
      // result.data is Payroll base type; service includes user relation at runtime
      const payrollData = result.data as any;

      if (userRole === 'HR' || userRole === 'ADMIN') {
        return res.status(200).json(successResponse(result.data, result.message));
      }

      if (userRole === 'EMPLOYEE') {
        if (payrollData.userId !== currentUserId) {
          return res.status(403).json(errorResponse('Access denied'));
        }
        return res.status(200).json(successResponse(result.data, result.message));
      }

      if (userRole === 'MANAGER') {
        if (payrollData.user?.managerId !== currentUserId) {
          return res.status(403).json(errorResponse('Access denied'));
        }
        return res.status(200).json(successResponse(result.data, result.message));
      }

      return res.status(403).json(errorResponse('Access denied'));
    } catch (error) {
      logApiError(req, 'payroll.getPayrollById', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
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
      logApiError(req, 'payroll.updatePayroll', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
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
      logApiError(req, 'payroll.deletePayroll', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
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
      logApiError(req, 'payroll.getPayrollStats', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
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
      logApiError(req, 'payroll.bulkProcessPayrolls', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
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
      logApiError(req, 'payroll.bulkPayPayrolls', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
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
      logApiError(req, 'payroll.sendPayrollEmail', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  }

  async generatePayrolls(req: Request, res: Response) {
    try {
      if (!req.user?.userId || !req.user?.role) {
        return res.status(401).json(errorResponse('Authentication required', undefined, req));
      }

      const userRole = req.user.role;

      // Only users with payroll:edit permission can generate payrolls
      if (!hasPermission(req.user!, 'payroll:edit')) {
        return res.status(403).json(errorResponse('Access denied. Insufficient permissions to generate payrolls'));
      }

      const result = await payrollService.generatePayrollsForCompany(getDb(req));

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(201).json(successResponse(result.data, result.message));
    } catch (error) {
      logApiError(req, 'payroll.generatePayrolls', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  }

  async processPayrolls(req: Request, res: Response) {
    try {
      if (!req.user?.userId || !req.user?.role) {
        return res.status(401).json(errorResponse('Authentication required', undefined, req));
      }

      const userRole = req.user.role;

      // Only users with payroll:edit permission can process payrolls
      if (!hasPermission(req.user!, 'payroll:edit')) {
        return res.status(403).json(errorResponse('Access denied. Insufficient permissions to process payrolls'));
      }

      const result = await payrollService.processPayrollsForCompany(getDb(req));

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      logApiError(req, 'payroll.processPayrolls', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  }

  async downloadPayslip(req: Request, res: Response) {
    try {
      if (!req.user?.userId || !req.user?.role) {
        return res.status(401).json(errorResponse('Authentication required', undefined, req));
      }

      const id = req.params['id'] as string;
      const userRole = req.user?.role;
      const currentUserId = req.user?.userId;

      const result = await payrollService.getPayrollById(id, getDb(req));
      if (!result.success) {
        return res.status(404).json(errorResponse(result.message));
      }

      // Service includes user relation at runtime; cast to any to access joined fields
      const payroll = result.data as any;

      if (!payroll.user) {
        return res.status(400).json(errorResponse('Payroll user data not found'));
      }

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
        baseSalary: Number(payroll.baseSalary),
        allowances: Number(payroll.allowances ?? 0),
        deductions: Number(payroll.deductions ?? 0),
        netSalary: Number(payroll.netSalary),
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
      logApiError(req, 'payroll.downloadPayslip', error);
      return res.status(500).json(errorResponse('Internal server error', undefined, req));
    }
  }
}
