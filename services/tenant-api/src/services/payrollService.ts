import { PrismaClient, Prisma } from '@prisma/tenant-client';
import { ensureResendSuccess } from '../lib/resend-result';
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

      // Calculate net salary
      const netSalary = data.baseSalary + 
        (data.allowances || 0) + 
        (data.overtime || 0) + 
        (data.bonus || 0) - 
        (data.deductions || 0);

      const payroll = await db.payroll.create({
        data: {
          userId: data.userId,
          month: data.month,
          year: data.year,
          baseSalary: data.baseSalary,
          allowances: data.allowances || 0,
          deductions: data.deductions || 0,
          netSalary: netSalary,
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
        return {
          success: false,
          message: 'Payroll not found'
        };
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
        const baseSalary = data.baseSalary ?? Number(existingPayroll.baseSalary);
        const allowances = data.allowances ?? Number(existingPayroll.allowances);
        const deductions = data.deductions ?? Number(existingPayroll.deductions);

        let premium: number;
        if (data.overtime !== undefined || data.bonus !== undefined) {
          premium = Number(data.overtime ?? 0) + Number(data.bonus ?? 0);
        } else {
          premium =
            Number(existingPayroll.netSalary) -
            Number(existingPayroll.baseSalary) -
            Number(existingPayroll.allowances) +
            Number(existingPayroll.deductions);
        }

        netSalary = new Prisma.Decimal(baseSalary + allowances + premium - deductions);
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
          ).catch(() => null);
        }).catch(() => null);

        if (data.status === 'PROCESSED') {
          const p = updatedPayroll as any;
          notificationService.create(
            existingPayroll.userId,
            'Payroll processed',
            `Your payroll for ${p.month}/${p.year} has been processed.`,
            db,
          ).catch(() => {});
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

      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];

      const monthName = monthNames[payroll.month - 1];
      const subject = `Your Payroll Statement - ${monthName} ${payroll.year}`;

      const emailHtml = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Payroll Statement</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
            .container { max-width: 650px; margin: 0 auto; padding: 20px; background: #f8fafc; }
            .header { background: linear-gradient(135deg, #059669, #047857); color: white; padding: 30px 20px; text-align: center; border-radius: 12px 12px 0 0; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
            .header h1 { margin: 0; font-size: 28px; font-weight: 700; }
            .header h2 { margin: 8px 0 0 0; font-size: 18px; font-weight: 400; opacity: 0.9; }
            .content { background: white; padding: 40px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
            .payroll-details { background: #f8fafc; padding: 25px; border-radius: 10px; margin: 25px 0; border: 1px solid #e2e8f0; }
            .payroll-details h3 { margin: 0 0 20px 0; color: #1e293b; font-size: 20px; font-weight: 600; }
            .detail-row { display: table; width: 100%; padding: 12px 0; border-bottom: 1px solid #e2e8f0; }
            .detail-row:last-child { border-bottom: none; font-weight: 600; font-size: 16px; background: #f1f5f9; margin: 10px -15px -15px -15px; padding: 15px; border-radius: 0 0 8px 8px; }
            .label { display: table-cell; width: 140px; color: #64748b; font-weight: 500; vertical-align: top; padding-right: 15px; }
            .value { display: table-cell; color: #1e293b; font-weight: 500; vertical-align: top; word-break: break-word; }
            .status { display: inline-block; padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
            .status-pending { background: #fef3c7; color: #92400e; }
            .status-processed { background: #dbeafe; color: #1e40af; }
            .status-paid { background: #d1fae5; color: #065f46; }
            .footer { text-align: center; margin-top: 35px; color: #64748b; font-size: 14px; line-height: 1.5; }
            .footer p { margin: 5px 0; }
            .greeting { font-size: 16px; margin-bottom: 20px; }
            .amount { font-family: 'Courier New', monospace; font-weight: 600; }
            .email-link { color: #2563eb; text-decoration: none; }
            .email-link:hover { text-decoration: underline; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>WorkSyncPro</h1>
              <h2>Payroll Statement</h2>
            </div>
            <div class="content">
              <div class="greeting">
                <p>Dear <strong>${payroll.user.firstName} ${payroll.user.lastName}</strong>,</p>
                <p>Please find your payroll statement for <strong>${monthName} ${payroll.year}</strong> below:</p>
              </div>
              
              <div class="payroll-details">
                <h3>Payroll Details</h3>
                <div class="detail-row">
                  <span class="label">Employee:</span>
                  <span class="value">${payroll.user.firstName} ${payroll.user.lastName}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Email:</span>
                  <span class="value"><a href="mailto:${payroll.user.email}" class="email-link">${payroll.user.email}</a></span>
                </div>
                <div class="detail-row">
                  <span class="label">Department:</span>
                  <span class="value">${payroll.user.department?.name || 'N/A'}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Position:</span>
                  <span class="value">${payroll.user.position?.title || 'N/A'}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Pay Period:</span>
                  <span class="value">${monthName} ${payroll.year}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Base Salary:</span>
                  <span class="value amount">$${Number(payroll.baseSalary).toLocaleString()}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Allowances:</span>
                  <span class="value amount">$${Number(payroll.allowances).toLocaleString()}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Deductions:</span>
                  <span class="value amount">$${Number(payroll.deductions).toLocaleString()}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Net Salary:</span>
                  <span class="value amount">$${Number(payroll.netSalary).toLocaleString()}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Status:</span>
                  <span class="value">
                    <span class="status status-${payroll.status.toLowerCase()}">${payroll.status}</span>
                  </span>
                </div>
                ${payroll.payDate ? `
                <div class="detail-row">
                  <span class="label">Pay Date:</span>
                  <span class="value">${new Date(payroll.payDate).toLocaleDateString()}</span>
                </div>
                ` : ''}
              </div>
              
              <p style="margin-top: 25px; padding: 15px; background: #f0f9ff; border-left: 4px solid #0ea5e9; border-radius: 4px;">
                <strong>Note:</strong> If you have any questions about this payroll statement, please contact your HR department.
              </p>
              
              <div class="footer">
                <p>This is an automated message from WorkSyncPro HR Management System.</p>
                <p>Generated on: ${new Date().toLocaleString()}</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;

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

      const emailResult = await resend.emails.send({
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
      });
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
          const basicSalary = employee.basicSalary ? Number(employee.basicSalary) : 0;
          const allowanceRows = (employee as typeof employee & { salaryAllowances?: { amount: unknown }[] }).salaryAllowances;
          const allowances = allowanceRows?.length
            ? allowanceRows.reduce((sum: number, a: { amount: unknown }) => sum + Number(a.amount), 0)
            : 0;
          const deductions = 0;
          const netSalary = basicSalary + allowances - deductions;

          const payroll = await db.payroll.create({
            data: {
              userId: employee.id,
              month: targetMonth,
              year: targetYear,
              baseSalary: basicSalary,
              allowances,
              deductions,
              netSalary,
              status: 'PENDING',
            },
          });

          console.log(`Generated payroll for ${employee.firstName} ${employee.lastName} - Base: $${basicSalary}, Allowances: $${allowances}, Net: $${netSalary}`);
          return {
            id: payroll.id,
            employee: `${employee.firstName} ${employee.lastName}`,
            email: employee.email,
            baseSalary: basicSalary,
            allowances,
            deductions,
            netSalary,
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
      const resend = new Resend(process.env.RESEND_API_KEY);

      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];

      const monthName = monthNames[targetMonth - 1];
      let emailsSent = 0;
      let emailsFailed = 0;
      const failedEmails: string[] = [];

      const emailResults = await Promise.allSettled(
        processedPayrolls.map(async (payroll) => {
          const subject = `Your Payroll Statement - ${monthName} ${targetYear}`;

          const emailHtml = `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <title>Payroll Statement</title>
              <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
                .container { max-width: 650px; margin: 0 auto; padding: 20px; background: #f8fafc; }
                .header { background: linear-gradient(135deg, #059669, #047857); color: white; padding: 30px 20px; text-align: center; border-radius: 12px 12px 0 0; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
                .header h1 { margin: 0; font-size: 28px; font-weight: 700; }
                .header h2 { margin: 8px 0 0 0; font-size: 18px; font-weight: 400; opacity: 0.9; }
                .content { background: white; padding: 40px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
                .payroll-details { background: #f8fafc; padding: 25px; border-radius: 10px; margin: 25px 0; border: 1px solid #e2e8f0; }
                .payroll-details h3 { margin: 0 0 20px 0; color: #1e293b; font-size: 20px; font-weight: 600; }
                .detail-row { display: table; width: 100%; padding: 12px 0; border-bottom: 1px solid #e2e8f0; }
                .detail-row:last-child { border-bottom: none; font-weight: 600; font-size: 16px; background: #f1f5f9; margin: 10px -15px -15px -15px; padding: 15px; border-radius: 0 0 8px 8px; }
                .label { display: table-cell; width: 140px; color: #64748b; font-weight: 500; vertical-align: top; padding-right: 15px; }
                .value { display: table-cell; color: #1e293b; font-weight: 500; vertical-align: top; word-break: break-word; }
                .status { display: inline-block; padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
                .status-pending { background: #fef3c7; color: #92400e; }
                .status-processed { background: #dbeafe; color: #1e40af; }
                .status-paid { background: #d1fae5; color: #065f46; }
                .footer { text-align: center; margin-top: 35px; color: #64748b; font-size: 14px; line-height: 1.5; }
                .footer p { margin: 5px 0; }
                .greeting { font-size: 16px; margin-bottom: 20px; }
                .amount { font-family: 'Courier New', monospace; font-weight: 600; }
                .email-link { color: #2563eb; text-decoration: none; }
                .email-link:hover { text-decoration: underline; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1>WorkSyncPro</h1>
                  <h2>Payroll Statement</h2>
                </div>
                <div class="content">
                  <div class="greeting">
                    <p>Dear <strong>${payroll.user.firstName} ${payroll.user.lastName}</strong>,</p>
                    <p>Please find your payroll statement for <strong>${monthName} ${targetYear}</strong> below:</p>
                  </div>
                  
                  <div class="payroll-details">
                    <h3>Payroll Details</h3>
                    <div class="detail-row">
                      <span class="label">Employee:</span>
                      <span class="value">${payroll.user.firstName} ${payroll.user.lastName}</span>
                    </div>
                    <div class="detail-row">
                      <span class="label">Email:</span>
                      <span class="value"><a href="mailto:${payroll.user.email}" class="email-link">${payroll.user.email}</a></span>
                    </div>
                    <div class="detail-row">
                      <span class="label">Department:</span>
                      <span class="value">${payroll.user.department?.name || 'N/A'}</span>
                    </div>
                    <div class="detail-row">
                      <span class="label">Position:</span>
                      <span class="value">${payroll.user.position?.title || 'N/A'}</span>
                    </div>
                    <div class="detail-row">
                      <span class="label">Pay Period:</span>
                      <span class="value">${monthName} ${targetYear}</span>
                    </div>
                    <div class="detail-row">
                      <span class="label">Base Salary:</span>
                      <span class="value amount">$${Number(payroll.baseSalary).toLocaleString()}</span>
                    </div>
                    <div class="detail-row">
                      <span class="label">Allowances:</span>
                      <span class="value amount">$${Number(payroll.allowances).toLocaleString()}</span>
                    </div>
                    <div class="detail-row">
                      <span class="label">Deductions:</span>
                      <span class="value amount">$${Number(payroll.deductions).toLocaleString()}</span>
                    </div>
                    <div class="detail-row">
                      <span class="label">Net Salary:</span>
                      <span class="value amount">$${Number(payroll.netSalary).toLocaleString()}</span>
                    </div>
                    <div class="detail-row">
                      <span class="label">Status:</span>
                      <span class="value">
                        <span class="status status-${payroll.status.toLowerCase()}">${payroll.status}</span>
                      </span>
                    </div>
                  </div>
                  
                  <p style="margin-top: 25px; padding: 15px; background: #f0f9ff; border-left: 4px solid #0ea5e9; border-radius: 4px;">
                    <strong>Note:</strong> If you have any questions about this payroll statement, please contact your HR department.
                  </p>
                  
                  <div class="footer">
                    <p>This is an automated message from WorkSyncPro HR Management System.</p>
                    <p>Generated on: ${new Date().toLocaleString()}</p>
                  </div>
                </div>
              </div>
            </body>
            </html>
          `;

          const emailResult = await resend.emails.send({
            from: process.env.RESEND_FROM_EMAIL || 'noreply@worksyncpro.systems',
            to: payroll.user.email,
            subject: subject,
            html: emailHtml,
          });

          ensureResendSuccess(emailResult, '[payrollService] payslip-batch');
          console.log(`Payroll email sent to ${payroll.user.email} for ${monthName} ${targetYear} (ID: ${emailResult.data?.id})`);
          return payroll.user.email;
        })
      );

      for (const result of emailResults) {
        if (result.status === 'fulfilled') {
          emailsSent++;
        } else {
          emailsFailed++;
          const errorMessage = result.reason instanceof Error ? result.reason.message : 'Unknown error';
          console.error(`Failed to send payroll email: ${errorMessage}`);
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
