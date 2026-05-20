import { PrismaClient, Prisma } from '@prisma/tenant-client';
import { ensureResendSuccess } from '../lib/resend-result';
import { config } from '../config/server';
import type { ApiResponse, PaginatedResponse } from '../types';
import { NotificationService } from './notificationService';

const notificationService = new NotificationService();


export interface CreatePayrollData {
  userId: string;
  month: number;
  year: number;
  baseSalary: number;
  allowances?: number;
  deductions?: number;
  overtime?: number;
  bonus?: number;
}

export interface UpdatePayrollData {
  baseSalary?: number;
  allowances?: number;
  deductions?: number;
  /** Folded into net with base/allow/ded (not stored as separate columns). */
  overtime?: number;
  bonus?: number;
  status?: 'PENDING' | 'PROCESSED' | 'PAID';
}

/** Calendar month/year for the previous month (payroll cycle). */
function previousMonthPeriod(now = new Date()): { month: number; year: number } {
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return { month: d.getMonth() + 1, year: d.getFullYear() };
}

export interface PayrollFilters {
  userId?: string;
  month?: number;
  year?: number;
  status?: string;
  departmentId?: string;
  managerId?: string;
}

export class PayrollService {
  async createPayroll(data: CreatePayrollData, db: PrismaClient): Promise<ApiResponse<any>> {
    try {
      // Check if user exists and belongs to the company
      const user = await db.user.findFirst({
        where: {
          id: data.userId,
        }
      });

      if (!user) {
        return {
          success: false,
          message: 'User not found or does not belong to the company'
        };
      }

      if ((user as { employmentType?: string }).employmentType === 'CONTRACTOR') {
        return {
          success: false,
          message:
            'Contractors are not on standard payroll runs. Record payments as vendor / off-cycle entries outside this flow.',
        };
      }

      // Check if payroll already exists for this user, month, and year
      const existingPayroll = await db.payroll.findUnique({
        where: {
          userId_month_year: {
            userId: data.userId,
            month: data.month,
            year: data.year
          }
        }
      });

      if (existingPayroll) {
        return {
          success: false,
          message: 'Payroll already exists for this user, month, and year'
        };
      }

      // Calculate net salary using Decimal arithmetic to avoid IEEE-754 float rounding errors.
      const netSalary = new Prisma.Decimal(data.baseSalary)
        .plus(new Prisma.Decimal(data.allowances ?? 0))
        .plus(new Prisma.Decimal(data.overtime ?? 0))
        .plus(new Prisma.Decimal(data.bonus ?? 0))
        .minus(new Prisma.Decimal(data.deductions ?? 0));

      const payroll = await db.payroll.create({
        data: {
          userId: data.userId,
          month: data.month,
          year: data.year,
          baseSalary: new Prisma.Decimal(data.baseSalary),
          allowances: new Prisma.Decimal(data.allowances ?? 0),
          deductions: new Prisma.Decimal(data.deductions ?? 0),
          netSalary,
          status: 'PENDING'
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              department: {
                select: {
                  id: true,
                  name: true
                }
              },
              position: {
                select: {
                  id: true,
                  title: true
                }
              }
            }
          }
        }
      });

      return {
        success: true,
        message: 'Payroll created successfully',
        data: payroll
      };
    } catch (error) {
      console.error('Error creating payroll:', error);
      return {
        success: false,
        message: 'Failed to create payroll',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getPayrolls(
    filters: PayrollFilters,
    page: number = 1,
    limit: number = 10,
    db: PrismaClient
  ): Promise<PaginatedResponse<any>> {
    try {
      const where: Prisma.PayrollWhereInput = {
        user: {
        }
      };

      // Apply filters
      if (filters.userId) {
        where.userId = filters.userId;
      }
      if (filters.month) {
        where.month = filters.month;
      }
      if (filters.year) {
        where.year = filters.year;
      }
      if (filters.status) {
        where.status = filters.status as any;
      }
      if (filters.departmentId) {
        where.user = {
          ...where.user,
          departmentId: filters.departmentId
        } as any;
      }
      if (filters.managerId) {
        where.user = {
          ...where.user,
          managerId: filters.managerId
        } as any;
      }

      const skip = (page - 1) * limit;

      const [payrolls, total] = await Promise.all([
        db.payroll.findMany({
          where,
          skip,
          take: limit,
          orderBy: [
            { year: 'desc' },
            { month: 'desc' },
            { createdAt: 'desc' }
          ],
          include: {
            user: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true,
                role: true,
                department: {
                  select: {
                    id: true,
                    name: true
                  }
                },
                position: {
                  select: {
                    id: true,
                    title: true
                  }
                }
              }
            }
          }
        }),
        db.payroll.count({ where })
      ]);

      const totalPages = Math.ceil(total / limit);

      return {
        success: true,
        message: 'Payrolls retrieved successfully',
        data: payrolls,
        pagination: {
          page,
          limit,
          total,
          totalPages
        }
      };
    } catch (error) {
      console.error('Error retrieving payrolls:', error);
      return {
        success: false,
        message: 'Failed to retrieve payrolls',
        error: error instanceof Error ? error.message : 'Unknown error',
        data: [],
        pagination: {
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 0
        }
      };
    }
  }

  async getPayrollById(payrollId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    try {
      const payroll = await db.payroll.findFirst({
        where: {
          id: payrollId,
          user: {
          }
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              managerId: true,
              department: {
                select: {
                  id: true,
                  name: true
                }
              },
              position: {
                select: {
                  id: true,
                  title: true
                }
              }
            }
          }
        }
      });

      if (!payroll) {
        return {
          success: false,
          message: 'Payroll not found'
        };
      }

      return {
        success: true,
        message: 'Payroll retrieved successfully',
        data: payroll
      };
    } catch (error) {
      console.error('Error retrieving payroll:', error);
      return {
        success: false,
        message: 'Failed to retrieve payroll',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async updatePayroll(
    payrollId: string,
    data: UpdatePayrollData,
    db: PrismaClient
  ): Promise<ApiResponse<any>> {
    try {
      const existingPayroll = await db.payroll.findFirst({
        where: {
          id: payrollId,
          user: {
          }
        }
      });

      if (!existingPayroll) {
        return { success: false, message: 'Payroll record not found' };
      }

      // Enforce valid status transitions
      if (data.status && data.status !== existingPayroll.status) {
        const validTransitions: Record<string, string[]> = {
          PENDING: ['PROCESSED'],
          PROCESSED: ['PAID'],
          PAID: [],
        };
        const allowed = validTransitions[existingPayroll.status as string] ?? [];
        if (!allowed.includes(data.status)) {
          return { success: false, message: `Cannot transition payroll from ${existingPayroll.status} to ${data.status}` };
        }
      }

      // Net = base + allowances + overtime + bonus − deductions (OT/bonus are not DB columns; they fold into net).
      let netSalary = existingPayroll.netSalary;
      const financialTouch =
        data.baseSalary !== undefined ||
        data.allowances !== undefined ||
        data.deductions !== undefined ||
        data.overtime !== undefined ||
        data.bonus !== undefined;

      if (financialTouch) {
        // Use Decimal arithmetic throughout to avoid IEEE-754 float rounding errors
        // on financial values (e.g. 1234.10 + 56.10 = 1290.1999999999998 in JS).
        const baseSalaryD = new Prisma.Decimal(data.baseSalary ?? existingPayroll.baseSalary);
        const allowancesD = new Prisma.Decimal(data.allowances ?? existingPayroll.allowances);
        const deductionsD = new Prisma.Decimal(data.deductions ?? existingPayroll.deductions);

        let premiumD: Prisma.Decimal;
        if (data.overtime !== undefined || data.bonus !== undefined) {
          premiumD = new Prisma.Decimal(data.overtime ?? 0).plus(new Prisma.Decimal(data.bonus ?? 0));
        } else {
          // Recover previously stored overtime+bonus as: net - base - allowances + deductions
          premiumD = new Prisma.Decimal(existingPayroll.netSalary)
            .minus(new Prisma.Decimal(existingPayroll.baseSalary))
            .minus(new Prisma.Decimal(existingPayroll.allowances))
            .plus(new Prisma.Decimal(existingPayroll.deductions));
        }

        netSalary = baseSalaryD.plus(allowancesD).plus(premiumD).minus(deductionsD);
      }

      const updateData: Prisma.PayrollUpdateInput = {
        ...((): Omit<UpdatePayrollData, 'overtime' | 'bonus'> => {
          const { overtime: _ot, bonus: _bn, ...rest } = data;
          return rest;
        })(),
        netSalary: new Prisma.Decimal(netSalary),
        updatedAt: new Date()
      };

      // If status is being updated to PROCESSED, set processedAt
      if (data.status === 'PROCESSED') {
        updateData.processedAt = new Date();
      }

      // If status is being updated to PAID, set payDate
      if (data.status === 'PAID') {
        updateData.payDate = new Date();
      }

      const updatedPayroll = await db.payroll.update({
        where: { id: payrollId },
        data: updateData,
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              role: true,
              department: {
                select: {
                  id: true,
                  name: true
                }
              },
              position: {
                select: {
                  id: true,
                  title: true
                }
              }
            }
          }
        }
      });

      // Fire-and-forget email when payroll is processed
      if (data.status === 'PROCESSED' || data.status === 'PAID') {
        import('../services/emailService').then(({ emailService }) => {
          const p = updatedPayroll as any;
          emailService.sendPayslipReady(
            p.user.email, p.user.firstName,
            p.month, p.year,
            `${p.netSalary}`,
            p.payslipUrl ?? undefined,
          ).catch((err: unknown) => console.warn('[payroll] payslip email failed:', err));
        }).catch((err: unknown) => console.warn('[payroll] emailService import failed:', err));

        if (data.status === 'PROCESSED') {
          const p = updatedPayroll as any;
          notificationService.create(
            existingPayroll.userId,
            'Payroll processed',
            `Your payroll for ${p.month}/${p.year} has been processed.`,
            db,
          ).catch((err: unknown) => console.warn('[payroll] notification create failed:', err));
        }
        if (data.status === 'PAID') {
          const p = updatedPayroll as any;
          notificationService.create(
            existingPayroll.userId,
            'Payroll paid',
            `Your payroll for ${p.month}/${p.year} has been marked as paid.`,
            db,
          ).catch(() => {});
        }
      }

      return {
        success: true,
        message: 'Payroll updated successfully',
        data: updatedPayroll
      };
    } catch (error) {
      console.error('Error updating payroll:', error);
      return {
        success: false,
        message: 'Failed to update payroll',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async deletePayroll(payrollId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    try {
      const payroll = await db.payroll.findFirst({
        where: {
          id: payrollId,
          user: {
          }
        }
      });

      if (!payroll) {
        return {
          success: false,
          message: 'Payroll not found'
        };
      }

      await db.payroll.delete({
        where: { id: payrollId }
      });

      return {
        success: true,
        message: 'Payroll deleted successfully'
      };
    } catch (error) {
      console.error('Error deleting payroll:', error);
      return {
        success: false,
        message: 'Failed to delete payroll',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getPayrollStats(db: PrismaClient, year?: number): Promise<ApiResponse<any>> {
    try {
      const where: Prisma.PayrollWhereInput = {
        user: {
        }
      };

      if (year) {
        where.year = year;
      }

      const [totalPayrolls, pendingPayrolls, processedPayrolls, paidPayrolls, totalAmount] = await Promise.all([
        db.payroll.count({ where }),
        db.payroll.count({ where: { ...where, status: 'PENDING' } }),
        db.payroll.count({ where: { ...where, status: 'PROCESSED' } }),
        db.payroll.count({ where: { ...where, status: 'PAID' } }),
        db.payroll.aggregate({
          where: { ...where, status: 'PAID' },
          _sum: {
            netSalary: true
          }
        })
      ]);

      // Get monthly breakdown
      const monthlyBreakdown = await db.payroll.groupBy({
        by: ['month', 'year'],
        where: { ...where, status: 'PAID' },
        _sum: {
          netSalary: true
        },
        _count: {
          id: true
        },
        orderBy: [
          { year: 'desc' },
          { month: 'desc' }
        ],
        take: 12
      });

      return {
        success: true,
        message: 'Payroll statistics retrieved successfully',
        data: {
          totalPayrolls,
          pendingPayrolls,
          processedPayrolls,
          paidPayrolls,
          totalAmount: totalAmount._sum.netSalary || 0,
          monthlyBreakdown
        }
      };
    } catch (error) {
      console.error('Error retrieving payroll statistics:', error);
      return {
        success: false,
        message: 'Failed to retrieve payroll statistics',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async bulkProcessPayrolls(
    payrollIds: string[],
    db: PrismaClient
  ): Promise<ApiResponse<any>> {
    try {
      const result = await db.payroll.updateMany({
        where: {
          id: {
            in: payrollIds
          },
          user: {
          },
          status: 'PENDING'
        },
        data: {
          status: 'PROCESSED',
          processedAt: new Date()
        }
      });

      return {
        success: true,
        message: `${result.count} payrolls processed successfully`,
        data: { count: result.count }
      };
    } catch (error) {
      console.error('Error bulk processing payrolls:', error);
      return {
        success: false,
        message: 'Failed to bulk process payrolls',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async bulkPayPayrolls(
    payrollIds: string[],
    db: PrismaClient
  ): Promise<ApiResponse<any>> {
    try {
      const result = await db.payroll.updateMany({
        where: {
          id: {
            in: payrollIds
          },
          user: {
          },
          status: 'PROCESSED'
        },
        data: {
          status: 'PAID',
          payDate: new Date()
        }
      });

      return {
        success: true,
        message: `${result.count} payrolls marked as paid successfully`,
        data: { count: result.count }
      };
    } catch (error) {
      console.error('Error bulk paying payrolls:', error);
      return {
        success: false,
        message: 'Failed to bulk pay payrolls',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async sendPayrollEmail(payrollId: string, db: PrismaClient): Promise<ApiResponse<any>> {
    try {
      // Get payroll with user details
      const payroll = await db.payroll.findFirst({
        where: {
          id: payrollId,
          user: {
            
          }
        },
        include: {
          user: {
            include: {
              department: true,
              position: true
            }
          }
        }
      });

      if (!payroll) {
        return {
          success: false,
          message: 'Payroll not found'
        };
      }

      // Import Resend here to avoid circular dependencies
      const { Resend } = await import('resend');
      const resend = new Resend(process.env.RESEND_API_KEY);

      const { payslipMonthName, buildPayslipStatementEmailHtml } = await import('./payslipStatementEmailHtml');
      const monthName = payslipMonthName(payroll.month);
      const subject = `Your Payroll Statement - ${monthName} ${payroll.year}`;

      const emailHtml = buildPayslipStatementEmailHtml({
        user: payroll.user,
        periodMonth: payroll.month,
        periodYear: payroll.year,
        baseSalary: payroll.baseSalary,
        allowances: payroll.allowances,
        deductions: payroll.deductions,
        netSalary: payroll.netSalary,
        status: payroll.status,
        payDate: payroll.payDate,
      });

      // Send email with payslip PDF attachment
      const { generatePayslipPdfBuffer } = await import('./payslipPdfService');
      const payrollSettings = await db.payrollSettings.findFirst();
      const currency = payrollSettings?.currency ?? 'USD';

      const pdfBuffer = await generatePayslipPdfBuffer({
        employeeName: `${payroll.user.firstName} ${payroll.user.lastName}`,
        email: payroll.user.email,
        department: payroll.user.department?.name,
        position: payroll.user.position?.title,
        month: payroll.month,
        year: payroll.year,
        baseSalary: Number(payroll.baseSalary),
        allowances: Number(payroll.allowances),
        deductions: Number(payroll.deductions),
        netSalary: Number(payroll.netSalary),
        status: payroll.status,
        payDate: payroll.payDate,
        currency,
      });
      const pdfBase64 = pdfBuffer.toString('base64');

      const emailTimeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Payroll email send timed out after 10s')), 10_000),
      );
      const emailResult = await Promise.race([
        resend.emails.send({
          from: process.env.RESEND_FROM_EMAIL || 'noreply@worksyncpro.systems',
          to: payroll.user.email,
          subject: subject,
          html: emailHtml,
          attachments: [
            {
              filename: `payslip-${payroll.year}-${String(payroll.month).padStart(2, '0')}.pdf`,
              content: pdfBase64,
            },
          ],
        }),
        emailTimeout,
      ]);
      ensureResendSuccess(emailResult, '[payrollService] payslip');

      console.log(`Payroll email sent to ${payroll.user.email} for ${monthName} ${payroll.year} (ID: ${emailResult.data?.id})`);

      return {
        success: true,
        message: 'Payroll email sent successfully',
        data: {
          emailId: emailResult.data?.id,
          recipient: payroll.user.email,
          payrollId: payroll.id,
          period: `${monthName} ${payroll.year}`
        }
      };
    } catch (error) {
      console.error('Error sending payroll email:', error);
      return {
        success: false,
        message: 'Failed to send payroll email',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async generatePayrollsForCompany(db: PrismaClient): Promise<ApiResponse<any>> {
    try {
      const now = new Date();
      const { month: targetMonth, year: targetYear } = previousMonthPeriod(now);

      console.log(`Generating payrolls for company - Month: ${targetMonth}, Year: ${targetYear}`);

      // Get all employees in the company (excluding ADMIN role)
      const employees = await db.user.findMany({
        where: {
          isActive: true,
          role: {
            not: 'ADMIN'
          },
          employmentType: { not: 'CONTRACTOR' },
        } as any,
        include: {
          position: true,
          department: true,
          salaryAllowances: {
            where: { isActive: true }
          }
        }
      });

      if (employees.length === 0) {
        return {
          success: false,
          message: 'No employees found to generate payrolls for'
        };
      }

      const generatedPayrolls = [];
      const errors = [];

      // Fetch all existing payrolls for this month in one query to avoid N+1
      const existingPayrolls = await db.payroll.findMany({
        where: {
          userId: { in: employees.map(e => e.id) },
          month: targetMonth,
          year: targetYear,
        },
        select: { userId: true },
      });
      const existingUserIds = new Set(existingPayrolls.map(p => p.userId));

      const newEmployees = employees.filter(emp => {
        if (existingUserIds.has(emp.id)) {
          console.log(`Payroll already exists for ${emp.firstName} ${emp.lastName} - ${targetMonth}/${targetYear}`);
          return false;
        }
        return true;
      });

      const results = await Promise.allSettled(
        newEmployees.map(async (employee) => {
          const basicSalaryD = employee.basicSalary
            ? new Prisma.Decimal(employee.basicSalary)
            : new Prisma.Decimal(0);
          const allowanceRows = (employee as typeof employee & { salaryAllowances?: { amount: unknown }[] }).salaryAllowances;
          const allowancesD = allowanceRows?.length
            ? allowanceRows.reduce(
                (sum: Prisma.Decimal, a: { amount: unknown }) => sum.plus(new Prisma.Decimal(String(a.amount))),
                new Prisma.Decimal(0),
              )
            : new Prisma.Decimal(0);
          const deductionsD = new Prisma.Decimal(0);
          const netSalaryD = basicSalaryD.plus(allowancesD).minus(deductionsD);

          const payroll = await db.payroll.create({
            data: {
              userId: employee.id,
              month: targetMonth,
              year: targetYear,
              baseSalary: basicSalaryD,
              allowances: allowancesD,
              deductions: deductionsD,
              netSalary: netSalaryD,
              status: 'PENDING',
            },
          });

          console.log(`Generated payroll for ${employee.firstName} ${employee.lastName} - Base: $${basicSalaryD}, Allowances: $${allowancesD}, Net: $${netSalaryD}`);
          return {
            id: payroll.id,
            employee: `${employee.firstName} ${employee.lastName}`,
            email: employee.email,
            baseSalary: Number(basicSalaryD),
            allowances: Number(allowancesD),
            deductions: Number(deductionsD),
            netSalary: Number(netSalaryD),
          };
        })
      );

      for (let i = 0; i < results.length; i++) {
        const result = results[i]!;
        const emp = newEmployees[i]!;
        if (result.status === 'fulfilled') {
          generatedPayrolls.push(result.value);
        } else {
          const errorMessage =
            result.reason instanceof Error ? result.reason.message : 'Unknown error';
          errors.push(`${emp.firstName} ${emp.lastName}: ${errorMessage}`);
          console.error(`Error generating payroll for ${emp.firstName} ${emp.lastName}:`, result.reason);
        }
      }

      return {
        success: true,
        message: `Generated ${generatedPayrolls.length} payroll records for ${targetMonth}/${targetYear}`,
        data: {
          generated: generatedPayrolls.length,
          totalEmployees: employees.length,
          month: targetMonth,
          year: targetYear,
          payrolls: generatedPayrolls,
          errors: errors
        }
      };
    } catch (error) {
      console.error('Error generating payrolls for company:', error);
      return {
        success: false,
        message: 'Failed to generate payrolls',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async processPayrollsForCompany(db: PrismaClient): Promise<ApiResponse<any>> {
    try {
      const now = new Date();
      const { month: targetMonth, year: targetYear } = previousMonthPeriod(now);

      console.log(`Processing payrolls for company - Month: ${targetMonth}, Year: ${targetYear}`);

      // Atomically transition PENDING → PROCESSED in a single statement.
      // If two calls race, only the first updateMany wins rows; the second gets count=0 and exits.
      const batchProcessedAt = new Date();
      const updateResult = await db.payroll.updateMany({
        where: {
          month: targetMonth,
          year: targetYear,
          status: 'PENDING',
        },
        data: {
          status: 'PROCESSED',
          processedAt: batchProcessedAt,
        },
      });

      if (updateResult.count === 0) {
        return {
          success: false,
          message: `No pending payrolls found for ${targetMonth}/${targetYear}`,
        };
      }

      // Fetch only the records updated in this batch (identified by exact processedAt timestamp)
      const processedPayrolls = await db.payroll.findMany({
        where: {
          month: targetMonth,
          year: targetYear,
          status: 'PROCESSED',
          processedAt: batchProcessedAt,
        },
        include: {
          user: {
            include: {
              department: true,
              position: true,
            },
          },
        },
      });

      // Send emails to all employees
      const { Resend } = await import('resend');
      const resend = new Resend(config.resendApiKey);

      const { payslipMonthName, buildPayslipStatementEmailHtml } = await import('./payslipStatementEmailHtml');
      const monthName = payslipMonthName(targetMonth);
      let emailsSent = 0;
      let emailsFailed = 0;
      const failedEmails: string[] = [];

      const emailResults = await Promise.allSettled(
        processedPayrolls.map(async (payroll) => {
          const subject = `Your Payroll Statement - ${monthName} ${targetYear}`;

          const emailHtml = buildPayslipStatementEmailHtml({
            user: payroll.user,
            periodMonth: targetMonth,
            periodYear: targetYear,
            baseSalary: payroll.baseSalary,
            allowances: payroll.allowances,
            deductions: payroll.deductions,
            netSalary: payroll.netSalary,
            status: payroll.status,
            payDate: payroll.payDate,
          });

          const batchEmailTimeout = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Payroll batch email send timed out after 10s')), 10_000),
          );
          const emailResult = await Promise.race([
            resend.emails.send({
              from: config.resendFromEmail,
              to: payroll.user.email,
              subject: subject,
              html: emailHtml,
            }),
            batchEmailTimeout,
          ]);

          ensureResendSuccess(emailResult, '[payrollService] payslip-batch');
          console.log(`Payroll email sent to ${payroll.user.email} for ${monthName} ${targetYear} (ID: ${emailResult.data?.id})`);
          return payroll.user.email;
        })
      );

      for (let i = 0; i < emailResults.length; i++) {
        const result = emailResults[i]!;
        if (result.status === 'fulfilled') {
          emailsSent++;
        } else {
          emailsFailed++;
          const email = processedPayrolls[i]?.user?.email ?? 'unknown';
          failedEmails.push(email);
          const errorMessage = result.reason instanceof Error ? result.reason.message : 'Unknown error';
          console.error(`Failed to send payroll email to ${email}: ${errorMessage}`);
        }
      }

      return {
        success: true,
        message: `Processed ${processedPayrolls.length} payrolls and sent ${emailsSent} emails`,
        data: {
          processed: processedPayrolls.length,
          emailsSent: emailsSent,
          emailsFailed: emailsFailed,
          failedEmails: failedEmails,
          month: targetMonth,
          year: targetYear
        }
      };
    } catch (error) {
      console.error('Error processing payrolls for company:', error);
      return {
        success: false,
        message: 'Failed to process payrolls',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }
}
