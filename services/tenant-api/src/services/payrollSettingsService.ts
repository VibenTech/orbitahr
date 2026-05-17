import { Prisma } from '@prisma/tenant-client';
import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

export interface UpdatePayrollSettingsData {
  payrollCycle?: 'monthly' | 'bi-weekly' | 'weekly';
  payrollDay?: number;
  payrollDayOfWeek?: number;
  specificPayrollDay?: number;
  autoGeneratePayrolls?: boolean;
  notificationEnabled?: boolean;
  notificationRoles?: string[];
  emailTemplate?: string;
  defaultAllowances?: number;
  defaultDeductions?: number;
  taxRate?: number;
  socialSecurityRate?: number;
  medicareRate?: number;
  currency?: string;
}

export class PayrollSettingsService {
  async getPayrollSettings(db: PrismaClient): Promise<ApiResponse<unknown>> {
    try {
      let settings = await db.payrollSettings.findFirst();
      if (!settings) {
        settings = await db.payrollSettings.create({
          data: {
            payrollCycle: 'monthly',
            payrollDay: 1,
            autoGeneratePayrolls: false,
            notificationEnabled: true,
            notificationRoles: ['HR', 'ADMIN'],
            defaultAllowances: 0,
            defaultDeductions: 0,
            taxRate: 0,
            socialSecurityRate: 0,
            medicareRate: 0,
            currency: 'USD',
          },
        });
      }
      return { success: true, message: 'Payroll settings retrieved successfully', data: settings };
    } catch (error) {
      return { success: false, message: 'Failed to retrieve payroll settings', error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  async updatePayrollSettings(data: UpdatePayrollSettingsData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    try {
      if (data.payrollCycle === 'monthly' && data.payrollDay !== undefined) {
        if (data.payrollDay < 1 || data.payrollDay > 31) {
          return { success: false, message: 'Payroll day must be between 1 and 31 for monthly cycle' };
        }
      }
      if ((data.payrollCycle === 'weekly' || data.payrollCycle === 'bi-weekly') && data.payrollDayOfWeek !== undefined) {
        if (data.payrollDayOfWeek < 0 || data.payrollDayOfWeek > 6) {
          return { success: false, message: 'Payroll day of week must be between 0 (Sunday) and 6 (Saturday)' };
        }
      }

      const updateData: Prisma.PayrollSettingsUpdateInput = { ...data, updatedAt: new Date() };
      if (data.defaultAllowances !== undefined) updateData.defaultAllowances = new Prisma.Decimal(data.defaultAllowances);
      if (data.defaultDeductions !== undefined) updateData.defaultDeductions = new Prisma.Decimal(data.defaultDeductions);
      if (data.taxRate !== undefined) updateData.taxRate = new Prisma.Decimal(data.taxRate);
      if (data.socialSecurityRate !== undefined) updateData.socialSecurityRate = new Prisma.Decimal(data.socialSecurityRate);
      if (data.medicareRate !== undefined) updateData.medicareRate = new Prisma.Decimal(data.medicareRate);

      const existing = await db.payrollSettings.findFirst();
      let settings;
      if (existing) {
        settings = await db.payrollSettings.update({ where: { id: existing.id }, data: updateData });
      } else {
        settings = await db.payrollSettings.create({
          data: {
            payrollCycle: data.payrollCycle || 'monthly',
            payrollDay: data.payrollDay || 1,
            payrollDayOfWeek: data.payrollDayOfWeek,
            specificPayrollDay: data.specificPayrollDay,
            autoGeneratePayrolls: data.autoGeneratePayrolls || false,
            notificationEnabled: data.notificationEnabled ?? true,
            notificationRoles: data.notificationRoles || ['HR', 'ADMIN'],
            emailTemplate: data.emailTemplate,
            defaultAllowances: new Prisma.Decimal(data.defaultAllowances || 0),
            defaultDeductions: new Prisma.Decimal(data.defaultDeductions || 0),
            taxRate: new Prisma.Decimal(data.taxRate || 0),
            socialSecurityRate: new Prisma.Decimal(data.socialSecurityRate || 0),
            medicareRate: new Prisma.Decimal(data.medicareRate || 0),
            currency: data.currency || 'USD',
          },
        });
      }
      return { success: true, message: 'Payroll settings updated successfully', data: settings };
    } catch (error) {
      return { success: false, message: 'Failed to update payroll settings', error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  async getNextPayrollDate(db: PrismaClient): Promise<ApiResponse<unknown>> {
    try {
      const settings = await db.payrollSettings.findFirst();
      if (!settings) return { success: false, message: 'Payroll settings not found' };

      const now = new Date();
      const payrollDay = settings.specificPayrollDay || settings.payrollDay;
      let nextPayrollDate: Date;

      switch (settings.payrollCycle) {
        case 'monthly':
          nextPayrollDate = new Date(now.getFullYear(), now.getMonth(), payrollDay);
          if (nextPayrollDate <= now) nextPayrollDate = new Date(now.getFullYear(), now.getMonth() + 1, payrollDay);
          break;
        case 'weekly': {
          if (settings.payrollDayOfWeek === null || settings.payrollDayOfWeek === undefined) {
            return { success: false, message: 'payrollDayOfWeek is required for this payroll cycle' };
          }
          const daysUntil = (settings.payrollDayOfWeek - now.getDay() + 7) % 7;
          nextPayrollDate = new Date(now);
          nextPayrollDate.setDate(now.getDate() + (daysUntil === 0 ? 7 : daysUntil));
          break;
        }
        case 'bi-weekly': {
          if (settings.payrollDayOfWeek === null || settings.payrollDayOfWeek === undefined) {
            return { success: false, message: 'payrollDayOfWeek is required for this payroll cycle' };
          }
          const ref = new Date(now.getFullYear(), now.getMonth(), 1);
          const daysSince = Math.floor((now.getTime() - ref.getTime()) / 86400000);
          const weeksSince = Math.floor(daysSince / 7);
          const nextBiWeek = weeksSince + (weeksSince % 2 === 0 ? 2 : 1);
          nextPayrollDate = new Date(ref);
          nextPayrollDate.setDate(ref.getDate() + nextBiWeek * 7 + settings.payrollDayOfWeek);
          break;
        }
        default:
          return { success: false, message: 'Invalid payroll cycle' };
      }

      return {
        success: true,
        message: 'Next payroll date calculated successfully',
        data: { nextPayrollDate, payrollCycle: settings.payrollCycle, payrollDay: settings.payrollDay, payrollDayOfWeek: settings.payrollDayOfWeek, specificPayrollDay: settings.specificPayrollDay, effectivePayrollDay: payrollDay },
      };
    } catch (error) {
      return { success: false, message: 'Failed to calculate next payroll date', error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }

  async shouldGeneratePayrolls(db: PrismaClient): Promise<ApiResponse<unknown>> {
    try {
      const settings = await db.payrollSettings.findFirst();
      if (!settings?.autoGeneratePayrolls) return { success: true, message: 'Auto generation disabled', data: { shouldGenerate: false } };

      const now = new Date();
      const payrollDay = settings.specificPayrollDay || settings.payrollDay;
      let shouldGenerate = false;
      let nextPayrollDate: Date;

      if (settings.payrollCycle === 'monthly') {
        shouldGenerate = now.getDate() === payrollDay;
        nextPayrollDate = new Date(now.getFullYear(), now.getMonth(), payrollDay);
        if (nextPayrollDate <= now) nextPayrollDate = new Date(now.getFullYear(), now.getMonth() + 1, payrollDay);
      } else {
        const result = await this.getNextPayrollDate(db);
        if (!result.success) return result;
        nextPayrollDate = (result.data as any).nextPayrollDate;
        const daysDiff = (nextPayrollDate.getTime() - now.getTime()) / 86400000;
        shouldGenerate = daysDiff <= 1 && daysDiff >= 0;
      }

      return {
        success: true,
        message: 'Payroll generation check completed',
        data: { shouldGenerate, nextPayrollDate, isSpecificDay: !!settings.specificPayrollDay, specificPayrollDay: settings.specificPayrollDay, effectivePayrollDay: payrollDay, currentDate: now, currentDay: now.getDate() },
      };
    } catch (error) {
      return { success: false, message: 'Failed to check payroll generation', error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }
}
