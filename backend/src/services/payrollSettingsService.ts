import { PrismaClient, Prisma } from '@prisma/client';
import type { ApiResponse } from '../types';

const prisma = new PrismaClient();

export interface CreatePayrollSettingsData {
  payrollCycle: 'monthly' | 'bi-weekly' | 'weekly';
  payrollDay: number;
  payrollDayOfWeek?: number;
  specificPayrollDay?: number;
  autoGeneratePayrolls: boolean;
  notificationEnabled: boolean;
  notificationRoles: string[];
  emailTemplate?: string;
  defaultAllowances: number;
  defaultDeductions: number;
  taxRate: number;
  socialSecurityRate: number;
  medicareRate: number;
  currency: string;
}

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
  async getPayrollSettings(companyId: string): Promise<ApiResponse<any>> {
    try {
      let settings = await prisma.payrollSettings.findUnique({
        where: { companyId }
      });

      // If no settings exist, create default settings
      if (!settings) {
        settings = await prisma.payrollSettings.create({
          data: {
            companyId,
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
            currency: 'USD'
          }
        });
      }

      return {
        success: true,
        message: 'Payroll settings retrieved successfully',
        data: settings
      };
    } catch (error) {
      console.error('Error retrieving payroll settings:', error);
      return {
        success: false,
        message: 'Failed to retrieve payroll settings',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async updatePayrollSettings(
    companyId: string,
    data: UpdatePayrollSettingsData
  ): Promise<ApiResponse<any>> {
    try {
      // Validate payroll day based on cycle
      if (data.payrollCycle === 'monthly' && data.payrollDay) {
        if (data.payrollDay < 1 || data.payrollDay > 31) {
          return {
            success: false,
            message: 'Payroll day must be between 1 and 31 for monthly cycle'
          };
        }
      }

      if ((data.payrollCycle === 'weekly' || data.payrollCycle === 'bi-weekly') && data.payrollDayOfWeek !== undefined) {
        if (data.payrollDayOfWeek < 0 || data.payrollDayOfWeek > 6) {
          return {
            success: false,
            message: 'Payroll day of week must be between 0 (Sunday) and 6 (Saturday)'
          };
        }
      }

      const updateData: Prisma.PayrollSettingsUpdateInput = {
        ...data,
        updatedAt: new Date()
      };

      // Convert numbers to Decimal for financial fields
      if (data.defaultAllowances !== undefined) {
        updateData.defaultAllowances = new Prisma.Decimal(data.defaultAllowances);
      }
      if (data.defaultDeductions !== undefined) {
        updateData.defaultDeductions = new Prisma.Decimal(data.defaultDeductions);
      }
      if (data.taxRate !== undefined) {
        updateData.taxRate = new Prisma.Decimal(data.taxRate);
      }
      if (data.socialSecurityRate !== undefined) {
        updateData.socialSecurityRate = new Prisma.Decimal(data.socialSecurityRate);
      }
      if (data.medicareRate !== undefined) {
        updateData.medicareRate = new Prisma.Decimal(data.medicareRate);
      }

      const settings = await prisma.payrollSettings.upsert({
        where: { companyId },
        update: updateData,
        create: {
          companyId,
          payrollCycle: data.payrollCycle || 'monthly',
          payrollDay: data.payrollDay || 1,
          payrollDayOfWeek: data.payrollDayOfWeek,
          specificPayrollDay: data.specificPayrollDay,
          autoGeneratePayrolls: data.autoGeneratePayrolls || false,
          notificationEnabled: data.notificationEnabled !== undefined ? data.notificationEnabled : true,
          notificationRoles: data.notificationRoles || ['HR', 'ADMIN'],
          emailTemplate: data.emailTemplate,
          defaultAllowances: new Prisma.Decimal(data.defaultAllowances || 0),
          defaultDeductions: new Prisma.Decimal(data.defaultDeductions || 0),
          taxRate: new Prisma.Decimal(data.taxRate || 0),
          socialSecurityRate: new Prisma.Decimal(data.socialSecurityRate || 0),
          medicareRate: new Prisma.Decimal(data.medicareRate || 0),
          currency: data.currency || 'USD'
        }
      });

      return {
        success: true,
        message: 'Payroll settings updated successfully',
        data: settings
      };
    } catch (error) {
      console.error('Error updating payroll settings:', error);
      return {
        success: false,
        message: 'Failed to update payroll settings',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getNextPayrollDate(companyId: string): Promise<ApiResponse<any>> {
    try {
      const settings = await prisma.payrollSettings.findUnique({
        where: { companyId }
      });

      if (!settings) {
        return {
          success: false,
          message: 'Payroll settings not found'
        };
      }

      const now = new Date();
      let nextPayrollDate: Date;

      // Determine which day to use for monthly payrolls
      const payrollDay = settings.specificPayrollDay || settings.payrollDay;

      // Use the regular schedule-based calculation
      switch (settings.payrollCycle) {
        case 'monthly':
          nextPayrollDate = new Date(now.getFullYear(), now.getMonth(), payrollDay);
          if (nextPayrollDate <= now) {
            nextPayrollDate = new Date(now.getFullYear(), now.getMonth() + 1, payrollDay);
          }
          break;

        case 'weekly':
          const daysUntilNextWeek = (settings.payrollDayOfWeek! - now.getDay() + 7) % 7;
          nextPayrollDate = new Date(now);
          nextPayrollDate.setDate(now.getDate() + (daysUntilNextWeek === 0 ? 7 : daysUntilNextWeek));
          break;

        case 'bi-weekly':
          // For bi-weekly, we need to calculate based on a reference date
          // For simplicity, we'll use the 1st of the current month as reference
          const referenceDate = new Date(now.getFullYear(), now.getMonth(), 1);
          const daysSinceReference = Math.floor((now.getTime() - referenceDate.getTime()) / (1000 * 60 * 60 * 24));
          const weeksSinceReference = Math.floor(daysSinceReference / 7);
          const nextBiWeeklyWeek = weeksSinceReference + (weeksSinceReference % 2 === 0 ? 2 : 1);
          
          nextPayrollDate = new Date(referenceDate);
          nextPayrollDate.setDate(referenceDate.getDate() + (nextBiWeeklyWeek * 7) + settings.payrollDayOfWeek!);
          break;

        default:
          return {
            success: false,
            message: 'Invalid payroll cycle'
          };
      }

      return {
        success: true,
        message: 'Next payroll date calculated successfully',
        data: {
          nextPayrollDate,
          payrollCycle: settings.payrollCycle,
          payrollDay: settings.payrollDay,
          payrollDayOfWeek: settings.payrollDayOfWeek,
          specificPayrollDay: settings.specificPayrollDay,
          effectivePayrollDay: payrollDay
        }
      };
    } catch (error) {
      console.error('Error calculating next payroll date:', error);
      return {
        success: false,
        message: 'Failed to calculate next payroll date',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async shouldGeneratePayrolls(companyId: string): Promise<ApiResponse<any>> {
    try {
      const settings = await prisma.payrollSettings.findUnique({
        where: { companyId }
      });

      if (!settings || !settings.autoGeneratePayrolls) {
        return {
          success: true,
          message: 'Auto generation disabled',
          data: { shouldGenerate: false }
        };
      }

      const now = new Date();
      let shouldGenerate = false;
      let nextPayrollDate: Date;

      // Determine which day to use for monthly payrolls
      const payrollDay = settings.specificPayrollDay || settings.payrollDay;

      // Check if today is the payroll day for monthly cycles
      if (settings.payrollCycle === 'monthly') {
        const today = now.getDate();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        
        // Check if today is the payroll day
        shouldGenerate = today === payrollDay;
        
        // Calculate next payroll date for reference
        nextPayrollDate = new Date(currentYear, currentMonth, payrollDay);
        if (nextPayrollDate <= now) {
          nextPayrollDate = new Date(currentYear, currentMonth + 1, payrollDay);
        }
      } else {
        // For weekly and bi-weekly, use the existing logic
        const nextPayrollResult = await this.getNextPayrollDate(companyId);
        if (!nextPayrollResult.success) {
          return nextPayrollResult;
        }

        nextPayrollDate = nextPayrollResult.data.nextPayrollDate;
        const timeDiff = nextPayrollDate.getTime() - now.getTime();
        const daysDiff = timeDiff / (1000 * 60 * 60 * 24);

        // Generate payrolls if we're within 1 day of the next payroll date
        shouldGenerate = daysDiff <= 1 && daysDiff >= 0;
      }

      return {
        success: true,
        message: 'Payroll generation check completed',
        data: {
          shouldGenerate,
          nextPayrollDate,
          isSpecificDay: !!settings.specificPayrollDay,
          specificPayrollDay: settings.specificPayrollDay,
          effectivePayrollDay: payrollDay,
          currentDate: now,
          currentDay: now.getDate()
        }
      };
    } catch (error) {
      console.error('Error checking payroll generation:', error);
      return {
        success: false,
        message: 'Failed to check payroll generation',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
