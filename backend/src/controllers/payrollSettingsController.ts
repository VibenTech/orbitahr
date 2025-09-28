import type { Request, Response } from 'express';
import { PayrollSettingsService } from '../services/payrollSettingsService';
import { successResponse, errorResponse } from '../utils/response';

const payrollSettingsService = new PayrollSettingsService();

export class PayrollSettingsController {
  async getPayrollSettings(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const result = await payrollSettingsService.getPayrollSettings(companyId);

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in getPayrollSettings:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async updatePayrollSettings(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const userRole = req.user?.role;

      // Only HR and Admin can update payroll settings
      if (userRole !== 'HR' && userRole !== 'ADMIN') {
        return res.status(403).json(errorResponse('Access denied. Only HR and Admin can update payroll settings'));
      }

      const {
        payrollCycle,
        payrollDay,
        payrollDayOfWeek,
        autoGeneratePayrolls,
        notificationEnabled,
        notificationRoles,
        emailTemplate,
        defaultAllowances,
        defaultDeductions,
        taxRate,
        socialSecurityRate,
        medicareRate,
        currency
      } = req.body;

      const result = await payrollSettingsService.updatePayrollSettings(companyId, {
        payrollCycle,
        payrollDay,
        payrollDayOfWeek,
        autoGeneratePayrolls,
        notificationEnabled,
        notificationRoles,
        emailTemplate,
        defaultAllowances,
        defaultDeductions,
        taxRate,
        socialSecurityRate,
        medicareRate,
        currency
      });

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in updatePayrollSettings:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async getNextPayrollDate(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const result = await payrollSettingsService.getNextPayrollDate(companyId);

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in getNextPayrollDate:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }

  async checkPayrollGeneration(req: Request, res: Response) {
    try {
      const companyId = req.user?.companyId;
      if (!companyId) {
        return res.status(401).json(errorResponse('Company ID not found'));
      }

      const result = await payrollSettingsService.shouldGeneratePayrolls(companyId);

      if (!result.success) {
        return res.status(400).json(errorResponse(result.message));
      }

      return res.status(200).json(successResponse(result.data, result.message));
    } catch (error) {
      console.error('Error in checkPayrollGeneration:', error);
      return res.status(500).json(errorResponse('Internal server error'));
    }
  }
}
