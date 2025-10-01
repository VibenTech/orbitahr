import { PrismaClient, Prisma } from '@prisma/client';
import type { User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import type { ApiResponse, PaginatedResponse } from '../types';

const prisma = new PrismaClient();

export interface CreateEmployeeData {
  email: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';
  companyId: string;
  departmentId?: string;
  positionId?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  hireDate: string;
  managerId?: string;
  jobType?: 'ONSITE' | 'REMOTE' | 'HYBRID';
  workingHours?: number;
  basicSalary?: number;
  salary?: number;
  allowances?: Array<{
    name: string;
    amount: number;
  }>;
  notes?: string;
}

export interface UpdateEmployeeData {
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';
  departmentId?: string;
  positionId?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  managerId?: string;
  isActive?: boolean;
  jobType?: 'ONSITE' | 'REMOTE' | 'HYBRID';
  workingHours?: number;
  basicSalary?: number;
  salary?: number;
  allowances?: Array<{
    name: string;
    amount: number;
  }>;
}

export interface EmployeeFilters {
  departmentId?: string;
  role?: string;
  isActive?: boolean;
  search?: string;
}

export class EmployeeService {
  async createEmployee(data: CreateEmployeeData, createdBy: string): Promise<ApiResponse<any>> {
    try {
      // Check if user already exists
      const existingUser = await prisma.user.findUnique({
        where: { email: data.email }
      });

      if (existingUser) {
        return {
          success: false,
          message: 'User with this email already exists'
        };
      }

      // Generate default password from environment variable
      const defaultPassword = process.env.DEFAULT_EMPLOYEE_PASSWORD || 'Welcome123!';
      const hashedPassword = await bcrypt.hash(defaultPassword, 12);

      // Create user
      const user = await prisma.user.create({
        data: {
          email: data.email,
          password: hashedPassword,
          firstName: data.firstName,
          lastName: data.lastName,
          role: data.role,
          companyId: data.companyId,
          departmentId: data.departmentId,
          positionId: data.positionId,
          phone: data.phone,
          address: data.address,
          city: data.city,
          country: data.country,
          dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
          hireDate: new Date(data.hireDate),
          managerId: data.managerId,
          jobType: data.jobType || 'ONSITE',
          workingHours: data.workingHours || 40,
          basicSalary: data.basicSalary ? new Prisma.Decimal(data.basicSalary) : null,
          salary: data.salary ? new Prisma.Decimal(data.salary) : null,
          isActive: true
        } as any,
        include: {
          company: true,
          department: true,
          manager: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true
            }
          }
        }
      });

      // Create salary allowances if provided
      if (data.allowances && data.allowances.length > 0) {
        await (prisma as any).salaryAllowance.createMany({
          data: data.allowances.map(allowance => ({
            userId: user.id,
            name: allowance.name,
            amount: new Prisma.Decimal(allowance.amount),
            isActive: true
          }))
        });
      }

      // Create leave balances for the new employee
      await this.createEmployeeLeaveBalances(user.id, data.companyId);

      // Remove password from response
      const { password, ...userWithoutPassword } = user;

      return {
        success: true,
        message: 'Employee created successfully',
        data: userWithoutPassword
      };
    } catch (error) {
      console.error('Error creating employee:', error);
      return {
        success: false,
        message: 'Failed to create employee',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getEmployees(
    companyId: string,
    page: number = 1,
    limit: number = 10,
    filters: EmployeeFilters = {}
  ): Promise<PaginatedResponse<any>> {
    try {
      const where: Prisma.UserWhereInput = {
        companyId,
        ...(filters.departmentId && { departmentId: filters.departmentId }),
        ...(filters.role && { role: filters.role as any }),
        ...(filters.isActive !== undefined && { isActive: filters.isActive }),
        ...(filters.search && {
          OR: [
            { firstName: { contains: filters.search, mode: 'insensitive' } },
            { lastName: { contains: filters.search, mode: 'insensitive' } },
            { email: { contains: filters.search, mode: 'insensitive' } }
          ]
        })
      };

      const skip = (page - 1) * limit;
      const [data, total] = await Promise.all([
        prisma.user.findMany({
          where,
          include: {
            company: true,
            department: true,
            position: {
              select: {
                id: true,
                title: true,
                description: true
              }
            },
            manager: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                email: true
              }
            },
            salaryAllowances: {
              where: { isActive: true }
            }
          } as any,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit
        }),
        prisma.user.count({ where })
      ]);

      const pagination = {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      };

      // Remove passwords from response
      const employeesWithoutPasswords = data.map(({ password, ...employee }) => employee);

      return {
        success: true,
        message: 'Employees retrieved successfully',
        data: employeesWithoutPasswords,
        pagination
      };
    } catch (error) {
      console.error('Error getting employees:', error);
      return {
        success: false,
        message: 'Failed to retrieve employees',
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

  async getEmployeeById(employeeId: string, companyId: string): Promise<ApiResponse<any>> {
    try {
      const employee = await prisma.user.findFirst({
        where: {
          id: employeeId,
          companyId
        },
        include: {
          company: true,
          department: true,
          position: {
            select: {
              id: true,
              title: true,
              description: true
            }
          },
          manager: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true
            }
          },
          salaryAllowances: {
            where: { isActive: true }
          }
        }
      });

      if (!employee) {
        return {
          success: false,
          message: 'Employee not found'
        };
      }

      // Remove password from response
      const { password, ...employeeWithoutPassword } = employee;

      return {
        success: true,
        message: 'Employee retrieved successfully',
        data: employeeWithoutPassword
      };
    } catch (error) {
      console.error('Error getting employee:', error);
      return {
        success: false,
        message: 'Failed to retrieve employee',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async updateEmployee(
    employeeId: string,
    data: UpdateEmployeeData,
    companyId: string
  ): Promise<ApiResponse<any>> {
    try {
      // Check if employee exists and belongs to company
      const existingEmployee = await prisma.user.findFirst({
        where: {
          id: employeeId,
          companyId
        }
      });

      if (!existingEmployee) {
        return {
          success: false,
          message: 'Employee not found'
        };
      }

      // Prepare update data
      const updateData: Prisma.UserUpdateInput = {
        ...(data.firstName !== undefined && { firstName: data.firstName }),
        ...(data.lastName !== undefined && { lastName: data.lastName }),
        ...(data.email !== undefined && { email: data.email }),
        ...(data.role && { role: data.role }),
        ...(data.departmentId && { departmentId: data.departmentId }),
        ...(data.positionId && { positionId: data.positionId }),
        ...(data.phone !== undefined && { phone: data.phone }),
        ...(data.address !== undefined && { address: data.address }),
        ...(data.city !== undefined && { city: data.city }),
        ...(data.country !== undefined && { country: data.country }),
        ...(data.dateOfBirth && { dateOfBirth: new Date(data.dateOfBirth) }),
        ...(data.managerId && { managerId: data.managerId }),
        ...(data.jobType && { jobType: data.jobType }),
        ...(data.workingHours && { workingHours: data.workingHours }),
        ...(data.basicSalary && { basicSalary: new Prisma.Decimal(data.basicSalary) }),
        ...(data.salary && { salary: new Prisma.Decimal(data.salary) }),
        ...(data.isActive !== undefined && { isActive: data.isActive })
      } as any;

      const updatedEmployee = await prisma.user.update({
        where: { id: employeeId },
        data: updateData,
        include: {
          company: true,
          department: true,
          manager: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true
            }
          },
          salaryAllowances: {
            where: { isActive: true }
          }
        } as any
      });

      // Update salary allowances if provided
      if (data.allowances) {
        // Delete existing allowances
        await (prisma as any).salaryAllowance.updateMany({
          where: { userId: employeeId },
          data: { isActive: false }
        });

        // Create new allowances
        if (data.allowances.length > 0) {
          await (prisma as any).salaryAllowance.createMany({
            data: data.allowances.map(allowance => ({
              userId: employeeId,
              name: allowance.name,
              amount: new Prisma.Decimal(allowance.amount),
              isActive: true
            }))
          });
        }
      }

      // Remove password from response
      const { password, ...employeeWithoutPassword } = updatedEmployee;

      return {
        success: true,
        message: 'Employee updated successfully',
        data: employeeWithoutPassword
      };
    } catch (error) {
      console.error('Error updating employee:', error);
      return {
        success: false,
        message: 'Failed to update employee',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async deleteEmployee(employeeId: string, companyId: string): Promise<ApiResponse<null>> {
    try {
      // Check if employee exists and belongs to company
      const existingEmployee = await prisma.user.findFirst({
        where: {
          id: employeeId,
          companyId
        }
      });

      if (!existingEmployee) {
        return {
          success: false,
          message: 'Employee not found'
        };
      }

      // Soft delete by setting isActive to false
      await prisma.user.update({
        where: { id: employeeId },
        data: { isActive: false }
      });

      return {
        success: true,
        message: 'Employee deleted successfully'
      };
    } catch (error) {
      console.error('Error deleting employee:', error);
      return {
        success: false,
        message: 'Failed to delete employee',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getDepartments(companyId: string): Promise<ApiResponse<any[]>> {
    try {
      const departments = await prisma.department.findMany({
        where: {
          companyId
        },
        select: {
          id: true,
          name: true,
          description: true
        },
        orderBy: { name: 'asc' }
      });

      return {
        success: true,
        message: 'Departments retrieved successfully',
        data: departments
      };
    } catch (error) {
      console.error('Error getting departments:', error);
      return {
        success: false,
        message: 'Failed to retrieve departments',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async getManagers(companyId: string): Promise<ApiResponse<any[]>> {
    try {
      const managers = await prisma.user.findMany({
        where: {
          companyId,
          role: {
            in: ['ADMIN', 'MANAGER', 'HR']
          },
          isActive: true
        },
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
          }
        },
        orderBy: [
          { role: 'asc' },
          { firstName: 'asc' }
        ]
      });

      return {
        success: true,
        message: 'Managers retrieved successfully',
        data: managers
      };
    } catch (error) {
      console.error('Error getting managers:', error);
      return {
        success: false,
        message: 'Failed to retrieve managers',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  // Create leave balances for a new employee
  private async createEmployeeLeaveBalances(userId: string, companyId: string): Promise<void> {
    try {
      // Get all active leave types for the company
      const leaveTypes = await prisma.leaveType.findMany({
        where: {
          companyId,
          isActive: true
        }
      });

      if (leaveTypes.length === 0) {
        console.log('No leave types found for company, skipping leave balance creation');
        return;
      }

      const currentYear = new Date().getFullYear();

      // Create leave balance records for each leave type
      const leaveBalanceData = leaveTypes.map(leaveType => ({
        userId,
        leaveTypeId: leaveType.id,
        year: currentYear,
        totalDays: leaveType.maxDaysPerYear,
        usedDays: 0,
        remainingDays: leaveType.maxDaysPerYear,
        isActive: true
      }));

      await prisma.employeeLeaveBalance.createMany({
        data: leaveBalanceData
      });

      console.log(`Created leave balances for employee ${userId} with ${leaveTypes.length} leave types`);
    } catch (error) {
      console.error('Error creating employee leave balances:', error);
      // Don't throw error here as it shouldn't prevent employee creation
    }
  }
}
