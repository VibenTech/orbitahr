import { PrismaClient, Prisma } from '@prisma/client';
import type { ApiResponse, PaginatedResponse } from '../types';

const prisma = new PrismaClient();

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
  overtime?: number;
  bonus?: number;
  status?: 'PENDING' | 'PROCESSED' | 'PAID';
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
  async createPayroll(data: CreatePayrollData, companyId: string): Promise<ApiResponse<any>> {
    try {
      // Check if user exists and belongs to the company
      const user = await prisma.user.findFirst({
        where: {
          id: data.userId,
          companyId
        }
      });

      if (!user) {
        return {
          success: false,
          message: 'User not found or does not belong to the company'
        };
      }

      // Check if payroll already exists for this user, month, and year
      const existingPayroll = await prisma.payroll.findUnique({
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

      const payroll = await prisma.payroll.create({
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
    companyId: string,
    page: number = 1,
    limit: number = 10
  ): Promise<PaginatedResponse<any>> {
    try {
      const where: Prisma.PayrollWhereInput = {
        user: {
          companyId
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
        prisma.payroll.findMany({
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
        prisma.payroll.count({ where })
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

  async getPayrollById(payrollId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const payroll = await prisma.payroll.findFirst({
        where: {
          id: payrollId,
          user: {
            companyId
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
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      const existingPayroll = await prisma.payroll.findFirst({
        where: {
          id: payrollId,
          user: {
            companyId
          }
        }
      });

      if (!existingPayroll) {
        return {
          success: false,
          message: 'Payroll not found'
        };
      }

      // Calculate new net salary if financial fields are updated
      let netSalary = existingPayroll.netSalary;
      if (data.baseSalary !== undefined || 
          data.allowances !== undefined || 
          data.deductions !== undefined) {
        
        const baseSalary = data.baseSalary ?? Number(existingPayroll.baseSalary);
        const allowances = data.allowances ?? Number(existingPayroll.allowances);
        const deductions = data.deductions ?? Number(existingPayroll.deductions);
        
        netSalary = new Prisma.Decimal(baseSalary + allowances - deductions);
      }

      const updateData: Prisma.PayrollUpdateInput = {
        ...data,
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

      const updatedPayroll = await prisma.payroll.update({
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

  async deletePayroll(payrollId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const payroll = await prisma.payroll.findFirst({
        where: {
          id: payrollId,
          user: {
            companyId
          }
        }
      });

      if (!payroll) {
        return {
          success: false,
          message: 'Payroll not found'
        };
      }

      // Only allow deletion of PENDING payrolls
      if (payroll.status !== 'PENDING') {
        return {
          success: false,
          message: 'Only pending payrolls can be deleted'
        };
      }

      await prisma.payroll.delete({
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

  async getPayrollStats(companyId: string, year?: number): Promise<ApiResponse<any>> {
    try {
      const where: Prisma.PayrollWhereInput = {
        user: {
          companyId
        }
      };

      if (year) {
        where.year = year;
      }

      const [totalPayrolls, pendingPayrolls, processedPayrolls, paidPayrolls, totalAmount] = await Promise.all([
        prisma.payroll.count({ where }),
        prisma.payroll.count({ where: { ...where, status: 'PENDING' } }),
        prisma.payroll.count({ where: { ...where, status: 'PROCESSED' } }),
        prisma.payroll.count({ where: { ...where, status: 'PAID' } }),
        prisma.payroll.aggregate({
          where: { ...where, status: 'PAID' },
          _sum: {
            netSalary: true
          }
        })
      ]);

      // Get monthly breakdown
      const monthlyBreakdown = await prisma.payroll.groupBy({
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
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      const result = await prisma.payroll.updateMany({
        where: {
          id: {
            in: payrollIds
          },
          user: {
            companyId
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
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      const result = await prisma.payroll.updateMany({
        where: {
          id: {
            in: payrollIds
          },
          user: {
            companyId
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
}
