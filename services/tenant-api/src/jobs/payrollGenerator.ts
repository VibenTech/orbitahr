import type { PrismaClient } from '@prisma/tenant-client';
import { Prisma } from '@prisma/tenant-client';
import { ensureResendSuccess } from '../lib/resend-result';
import { PayrollSettingsService } from '../services/payrollSettingsService';
import { Resend } from 'resend';
import { config } from '../config/server';

const payrollSettingsService = new PayrollSettingsService();

export interface PayrollGenerationResult {
  payrollsGenerated: number;
  errors: string[];
  success: boolean;
}

export class PayrollGenerator {
  private resend: Resend;

  constructor() {
    this.resend = config.resendClient;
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

      const rawAllowances = String(settings.defaultAllowances ?? 0);
      const parsedAllowances = parseFloat(rawAllowances);
      if (Number.isNaN(parsedAllowances) || parsedAllowances < 0) {
        result.success = false;
        result.errors.push(`Invalid value for allowances: ${rawAllowances}`);
        return result;
      }
      const rawDeductions = String(settings.defaultDeductions ?? 0);
      const parsedDeductions = parseFloat(rawDeductions);
      if (Number.isNaN(parsedDeductions) || parsedDeductions < 0) {
        result.success = false;
        result.errors.push(`Invalid value for deductions: ${rawDeductions}`);
        return result;
      }

      const PAGE_SIZE = 200;
      let lastUserId: string | undefined;

      for (;;) {
        const users = await db.user.findMany({
          where: {
            isActive: true,
            basicSalary: { not: null },
            ...(lastUserId ? { id: { gt: lastUserId } } : {}),
          },
          orderBy: { id: 'asc' },
          take: PAGE_SIZE,
          include: { position: true, department: true },
        });

        if (users.length === 0) break;
        lastUserId = users[users.length - 1]!.id;

        const batchRows: Prisma.PayrollCreateManyInput[] = [];

        for (const user of users) {
          if (!user.basicSalary || Number(user.basicSalary) <= 0) {
            result.errors.push(`User ${user.firstName} ${user.lastName} has no basic salary set`);
            continue;
          }

          const base = parseFloat(String(user.basicSalary));
          const netSalary = new Prisma.Decimal(base)
            .plus(new Prisma.Decimal(parsedAllowances))
            .minus(new Prisma.Decimal(parsedDeductions));

          const empCurrency = (user as { currency?: string }).currency || settings?.currency || 'USD';

          batchRows.push({
            userId: user.id,
            month: currentMonth,
            year: currentYear,
            baseSalary: new Prisma.Decimal(base),
            allowances: new Prisma.Decimal(parsedAllowances),
            deductions: new Prisma.Decimal(parsedDeductions),
            netSalary,
            status: 'PENDING',
            currency: empCurrency,
          });
        }

        if (batchRows.length === 0) {
          continue;
        }

        try {
          await db.$transaction(async (tx) => {
            await tx.payroll.createMany({ data: batchRows });
          });
          result.payrollsGenerated += batchRows.length;
        } catch (error) {
          result.errors.push(
            `Batch insert failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
          );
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
        where: { isActive: true, roleRef: { name: { in: settings.notificationRoles } } },
        select: { email: true },
      });

      if (!notificationUsers.length) return;

      const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
      const subject = `Payroll Generated - ${monthNames[month - 1]} ${year}`;
      const html = settings.emailTemplate || `<h2>Payroll Generation Complete</h2><p>${payrollsGenerated} payrolls generated for ${monthNames[month - 1]} ${year}.</p>`;

      for (const user of notificationUsers) {
        try {
          const sendResult = await this.resend.emails.send({
            from: process.env['RESEND_FROM_EMAIL'] || 'noreply@orbitahr.app',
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
