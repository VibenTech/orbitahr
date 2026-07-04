import type { Request, Response } from 'express';
import { PayrollSettingsService } from '../services/payrollSettingsService';
import { successResponse, errorResponse } from '../utils/response';
import { getDb } from '../utils/getDb';

import { hasPermission } from '../utils/hasPermission';

const payrollSettingsService = new PayrollSettingsService();

export class PayrollSettingsController {
  getPayrollSettings = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await payrollSettingsService.getPayrollSettings(getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  updatePayrollSettings = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user?.isSuperAdmin && !hasPermission(req.user!, 'payroll:edit')) {
        res.status(403).json(errorResponse('Access denied. Only HR and Admin can update payroll settings'));
        return;
      }

      const { payrollCycle, payrollDay, payrollDayOfWeek, autoGeneratePayrolls, notificationEnabled,
        notificationRoles, emailTemplate, defaultAllowances, defaultDeductions, taxRate,
        socialSecurityRate, medicareRate, currency } = req.body;

      const result = await payrollSettingsService.updatePayrollSettings(
        { payrollCycle, payrollDay, payrollDayOfWeek, autoGeneratePayrolls, notificationEnabled,
          notificationRoles, emailTemplate, defaultAllowances, defaultDeductions, taxRate,
          socialSecurityRate, medicareRate, currency },
        getDb(req),
      );
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  getNextPayrollDate = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await payrollSettingsService.getNextPayrollDate(getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };

  checkPayrollGeneration = async (req: Request, res: Response): Promise<void> => {
    try {
      const result = await payrollSettingsService.shouldGeneratePayrolls(getDb(req));
      res.status(result.success ? 200 : 400).json(
        result.success ? successResponse(result.data, result.message) : errorResponse(result.message),
      );
    } catch (error) {
      res.status(500).json(errorResponse('Internal server error'));
    }
  };
}
