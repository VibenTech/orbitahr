import type { PrismaClient } from '@prisma/tenant-client';
import { ensureResendSuccess } from '../lib/resend-result';
import { PayrollSettingsService } from '../services/payrollSettingsService';
import { PayrollService } from '../services/payrollService';
import { Resend } from 'resend';

const payrollSettingsService = new PayrollSettingsService();
const payrollService = new PayrollService();

export interface PayrollGenerationResult {
  payrollsGenerated: number;
  errors: string[];
  success: boolean;
}

export class PayrollGenerator {
  private resend: Resend;

  constructor() {
    this.resend = new Resend(process.env['RESEND_API_KEY']);
  }

  async generatePayrolls(db: PrismaClient): Promise<PayrollGenerationResult> {
    const result: PayrollGenerationResult = { payrollsGenerated: 0, errors: [], success: true };

    try {
      const shouldGenerateResult = await payrollSettingsService.shouldGeneratePayrolls(db);
      if (!shouldGenerateResult.success || !(shouldGenerateResult.data as any)?.shouldGenerate) {
        return result;
      }

      const settings = await db.payrollSettings.findFirst();
      if (!settings?.autoGeneratePayrolls) return result;

      const currentDate = new Date();
      const currentMonth = currentDate.getMonth() + 1;
      const currentYear = currentDate.getFullYear();

      const existingCount = await db.payroll.count({ where: { month: currentMonth, year: currentYear } });
      if (existingCount > 0) return result;

      const users = await db.user.findMany({
        where: { isActive: true, basicSalary: { not: null } },
        include: { position: true, department: true },
      });

      for (const user of users) {
        try {
          if (!user.basicSalary || Number(user.basicSalary) <= 0) {
            result.errors.push(`User ${user.firstName} ${user.lastName} has no basic salary set`);
            continue;
          }

          // Pass salary values as numbers parsed from their Decimal string representation
          // to preserve precision (avoid IEEE-754 float truncation before Decimal wrapping).
          const rawAllowances = String(settings.defaultAllowances ?? 0);
          const parsedAllowances = parseFloat(rawAllowances);
          if (isNaN(parsedAllowances) || parsedAllowances < 0) {
            result.errors.push(`Invalid value for allowances: ${rawAllowances}`);
            continue;
          }
          const rawDeductions = String(settings.defaultDeductions ?? 0);
          const parsedDeductions = parseFloat(rawDeductions);
          if (isNaN(parsedDeductions) || parsedDeductions < 0) {
            result.errors.push(`Invalid value for deductions: ${rawDeductions}`);
            continue;
          }
          const payrollResult = await payrollService.createPayroll({
            userId: user.id,
            month: currentMonth,
            year: currentYear,
            baseSalary: parseFloat(String(user.basicSalary)),
            allowances: parsedAllowances,
            deductions: parsedDeductions,
          }, db);

          if (payrollResult.success) {
            result.payrollsGenerated++;
          } else {
            result.errors.push(`Failed payroll for ${user.firstName} ${user.lastName}: ${payrollResult.message}`);
          }
        } catch (error) {
          result.errors.push(`Error for ${user.firstName} ${user.lastName}: ${error instanceof Error ? error.message : 'Unknown'}`);
        }
      }

      if (settings.notificationEnabled && result.payrollsGenerated > 0) {
        await this.sendPayrollNotification(db, settings, result.payrollsGenerated, currentMonth, currentYear);
      }

      return result;
    } catch (error) {
      result.success = false;
      result.errors.push(error instanceof Error ? error.message : 'Unknown error');
      return result;
    }
  }

  private async sendPayrollNotification(
    db: PrismaClient,
    settings: any,
    payrollsGenerated: number,
    month: number,
    year: number,
  ): Promise<void> {
    try {
      const notificationUsers = await db.user.findMany({
        where: { isActive: true, role: { in: settings.notificationRoles } },
        select: { email: true },
      });

      if (!notificationUsers.length) return;

      const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
      const subject = `Payroll Generated - ${monthNames[month - 1]} ${year}`;
      const html = settings.emailTemplate || `<h2>Payroll Generation Complete</h2><p>${payrollsGenerated} payrolls generated for ${monthNames[month - 1]} ${year}.</p>`;

      for (const user of notificationUsers) {
        try {
          const sendResult = await this.resend.emails.send({
            from: process.env['RESEND_FROM_EMAIL'] || 'noreply@worksyncpro.systems',
            to: user.email,
            subject,
            html,
          });
          ensureResendSuccess(sendResult, '[payrollGenerator]');
        } catch (error) {
          console.error(`Failed to send notification to ${user.email}:`, error);
        }
      }
    } catch (error) {
      console.error('Error sending payroll notifications:', error);
    }
  }
}
