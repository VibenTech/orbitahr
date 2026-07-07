import { Prisma } from '@prisma/tenant-client';
import type { PrismaClient } from '@prisma/tenant-client';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import type { ApiResponse, PaginatedResponse } from '../types';
import { config } from '../config/server';

function generateTempPassword(): string {
  // 16 random bytes → base64 → first 20 chars, always contains mixed chars
  return randomBytes(16).toString('base64').slice(0, 20);
}

export interface CreateEmployeeData {
  email: string;
  password?: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';
  roleId?: string;
  departmentId?: string;
  positionId?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  hireDate: string;
  probationEndDate?: string;
  contractEndDate?: string;
  jobType?: 'ONSITE' | 'REMOTE' | 'HYBRID';
  employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACTOR' | 'INTERN';
  workingHours?: number;
  basicSalary?: number;
  salary?: number;
  currencyId?: string;
  allowances?: Array<{ name: string; amount: number }>;
  managerId?: string;
  biometricId?: string | null;
  avatarUrl?: string | null;
}

export interface UpdateEmployeeData {
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: 'ADMIN' | 'MANAGER' | 'HR' | 'EMPLOYEE';
  roleId?: string;
  departmentId?: string | null;
  positionId?: string | null;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  dateOfBirth?: string;
  probationEndDate?: string;
  contractEndDate?: string;
  managerId?: string | null;
  isActive?: boolean;
  jobType?: 'ONSITE' | 'REMOTE' | 'HYBRID';
  employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACTOR' | 'INTERN';
  workingHours?: number;
  basicSalary?: number;
  salary?: number;
  currencyId?: string;
  allowances?: Array<{ name: string; amount: number }>;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  biometricId?: string | null;
  avatarUrl?: string | null;
}

export interface EmployeeFilters {
  departmentId?: string;
  role?: string;
  isActive?: boolean;
  search?: string;
  managerId?: string;
  status?: string;
}

export interface OrgChartNode {
  id: string;
  name: string;
  title: string | null;
  departmentName: string | null;
  managerId: string | null;
  children: OrgChartNode[];
}

interface DeleteEmployeeActor {
  userId: string;
  role?: string;
  isSuperAdmin?: boolean;
}

const USER_SELECT = {
  id: true, email: true, firstName: true, lastName: true,
  avatar: true, avatarUrl: true, phone: true, address: true, city: true, country: true,
  dateOfBirth: true, hireDate: true,
  probationEndDate: true, contractEndDate: true,
  isActive: true, departmentId: true, positionId: true, biometricId: true,
  emergencyContactName: true, emergencyContactPhone: true, emergencyContactRelation: true,
  employmentType: true, jobType: true, workingHours: true, basicSalary: true, salary: true,
  currency: true, currencyId: true,
  createdAt: true, updatedAt: true,
  currencyRef: { select: { id: true, code: true, name: true, symbol: true } },
  department: { select: { id: true, name: true } },
  position: { select: { id: true, title: true } },
  manager: { select: { id: true, firstName: true, lastName: true, email: true } },
  salaryAllowances: { where: { isActive: true } },
  roleRef: { select: { id: true, name: true, label: true, isSuperAdmin: true } },
};

function calculateDiff(oldObj: any, newObj: any): { oldValues: any; newValues: any } {
  const oldValues: any = {};
  const newValues: any = {};
  
  for (const key in newObj) {
    if (Object.prototype.hasOwnProperty.call(newObj, key)) {
      const oldVal = oldObj[key];
      const newVal = newObj[key];

      // Deep compare for simple values or dates/decimals
      const isDate = oldVal instanceof Date || newVal instanceof Date;
      const isDecimal = (oldVal && oldVal.toNumber) || (newVal && newVal.toNumber);

      let changed = false;
      if (isDate) {
        changed = new Date(oldVal).getTime() !== new Date(newVal).getTime();
      } else if (isDecimal) {
        changed = String(oldVal) !== String(newVal);
      } else {
        changed = JSON.stringify(oldVal) !== JSON.stringify(newVal);
      }

      if (changed) {
        oldValues[key] = oldVal;
        newValues[key] = newVal;
      }
    }
  }
  return { oldValues, newValues };
}

export class EmployeeService {
  async createEmployee(
    data: CreateEmployeeData,
    db: PrismaClient,
    tenantSlug?: string,
  ): Promise<ApiResponse<unknown>> {
    const existing = await db.user.findUnique({ where: { email: data.email } });
    if (existing) return { success: false, message: 'User with this email already exists' };

    if (data.departmentId) {
      const dept = await db.department.findUnique({ where: { id: data.departmentId } });
      if (!dept) return { success: false, message: 'Department not found' };
    }

    // ── Date Validation ──────────────────────────────────────────────────────
    const dob = data.dateOfBirth ? new Date(data.dateOfBirth) : null;
    const hire = new Date(data.hireDate);
    const today = new Date();

    if (dob && dob > today) return { success: false, message: 'Date of birth cannot be in the future' };
    if (hire < (dob || new Date(0))) return { success: false, message: 'Hire date cannot be before date of birth' };
    
    // Minimum age check (e.g. 16 years)
    if (dob) {
      const age = today.getFullYear() - dob.getFullYear();
      if (age < 16) return { success: false, message: 'Employee must be at least 16 years old' };
    }

    const plainPassword = data.password?.trim() || generateTempPassword();
    const hashedPassword = await bcrypt.hash(plainPassword, 12);
    // ... rest same

    let roleEnum = data.role;
    let roleId = data.roleId;

    // Synchronize role enum and roleId model reference
    if (roleId) {
      const roleModel = await db.role.findUnique({ where: { id: roleId } });
      if (roleModel) {
        roleEnum = roleModel.name as any;
      }
    } else if (roleEnum) {
      const roleModel = await db.role.findUnique({ where: { name: roleEnum } });
      if (roleModel) {
        roleId = roleModel.id;
      }
    }

    // Resolve the selected currency (keep the `currency` string in sync with the FK)
    const currencyFields = await this.resolveCurrencyFields(data.currencyId, db);

    const user = await db.user.create({
      data: {
        email: data.email,
        password: hashedPassword,
        firstName: data.firstName,
        lastName: data.lastName,
        roleId: roleId,
        departmentId: data.departmentId,
        positionId: data.positionId,
        ...currencyFields,
// ... rest of data object
        phone: data.phone,
        address: data.address,
        city: data.city,
        country: data.country,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        hireDate: new Date(data.hireDate),
        probationEndDate: data.probationEndDate ? new Date(data.probationEndDate) : null,
        contractEndDate: data.contractEndDate ? new Date(data.contractEndDate) : null,
        managerId: data.managerId,
        jobType: data.jobType ?? 'ONSITE',
        employmentType: data.employmentType ?? 'FULL_TIME',
        workingHours: data.workingHours ?? 40,
        basicSalary: data.basicSalary ? new Prisma.Decimal(data.basicSalary) : null,
        salary: data.salary ? new Prisma.Decimal(data.salary) : null,
        isActive: true,
        biometricId: data.biometricId || null,
        avatarUrl: data.avatarUrl || null,
      } as any,
      select: USER_SELECT,
    }) as any;

    if (data.allowances?.length) {
      await db.salaryAllowance.createMany({
        data: data.allowances.map((a) => ({
          userId: user.id,
          name: a.name,
          amount: new Prisma.Decimal(a.amount),
          isActive: true,
        })),
      });
    }

    await this.createEmployeeLeaveBalances(user.id, db);

    // Send onboarding welcome email to the employee
    if (tenantSlug && process.env.NODE_ENV !== 'test') {
      try {
        const MasterPrisma = await import('@prisma/master-client');
        const masterDb = new MasterPrisma.PrismaClient({
          datasources: { db: { url: process.env['MASTER_DATABASE_URL'] } },
        });
        const tenant = await masterDb.tenant.findUnique({ where: { slug: tenantSlug } });
        const companyName = tenant?.name || tenantSlug.charAt(0).toUpperCase() + tenantSlug.slice(1);
        await masterDb.$disconnect();

        const baseUrl = (config.frontendUrl || '').split(',')[0]?.trim() || 'http://localhost:3000';
        let tenantUrl = baseUrl;
        
        try {
          const urlObj = new URL(baseUrl);
          if (tenant?.customDomain) {
            urlObj.hostname = tenant.customDomain;
          } else {
            const subdomainPrefix = tenant?.subdomain || tenantSlug;
            if (urlObj.hostname === 'localhost' || urlObj.hostname === '127.0.0.1') {
              urlObj.hostname = `${subdomainPrefix}.localhost`;
            } else {
              urlObj.hostname = `${subdomainPrefix}.${urlObj.hostname}`;
            }
          }
          tenantUrl = urlObj.origin;
        } catch (e) {
          console.error('[employeeService] Failed to parse frontendUrl:', e);
          tenantUrl = `http://${tenantSlug}.localhost:3000`;
        }

        const loginUrl = `${tenantUrl.replace(/\/$/, '')}/login`;

        const { emailService } = await import('./emailService');
        await emailService.sendEmployeeWelcome(
          user.email,
          user.firstName,
          user.email,
          plainPassword,
          loginUrl,
          companyName,
        );
      } catch (err) {
        console.error('[employeeService] Failed to send welcome email:', err);
      }
    }

    const formatted = {
      ...user,
      role: (user as any).roleRef?.name || (user as any).role || '',
    };
    return { success: true, message: 'Employee created successfully', data: formatted };
  }

  async getEmployees(
    page = 1,
    limit = 10,
    filters: EmployeeFilters = {},
    db: PrismaClient,
  ): Promise<PaginatedResponse<unknown>> {
    const where: Prisma.UserWhereInput = {
      isActive: filters.isActive !== undefined ? filters.isActive : true,
      ...(filters.departmentId && { departmentId: filters.departmentId }),
      ...(filters.role && { roleRef: { name: filters.role } }),
      ...(filters.managerId && { managerId: filters.managerId }),
      ...(filters.search && {
        OR: [
          { firstName: { contains: filters.search, mode: 'insensitive' } },
          { lastName: { contains: filters.search, mode: 'insensitive' } },
          { email: { contains: filters.search, mode: 'insensitive' } },
        ],
      }),
    };

    // Query all matching employees first to compute status-based filtering accurately
    const rawData = await db.user.findMany({
      where,
      select: USER_SELECT,
      orderBy: { createdAt: 'desc' }
    });

    const today = new Date();
    const approvedLeaves = await db.leaveRequest.findMany({
      where: {
        userId: { in: rawData.map((u: any) => u.id) },
        status: 'APPROVED',
        startDate: { lte: today },
        endDate: { gte: today },
      },
      select: { userId: true },
    });
    const onLeaveUserIds = new Set(approvedLeaves.map((l) => l.userId));

    let formatted = rawData.map((user: any) => {
      let status = 'ACTIVE';
      if (onLeaveUserIds.has(user.id)) {
        status = 'ON_LEAVE';
      } else if (user.contractEndDate && new Date(user.contractEndDate).getTime() < today.getTime() + 30 * 24 * 60 * 60 * 1000) {
        status = 'NOTICE';
      }
      return {
        ...user,
        role: user.roleRef?.name || user.role || '',
        status,
      };
    });

    // Apply status filter in-memory if specified
    if (filters.status) {
      const targetStatus = filters.status.toUpperCase();
      formatted = formatted.filter((emp: any) => emp.status === targetStatus);
    }

    const total = formatted.length;
    const paginatedData = formatted.slice((page - 1) * limit, page * limit);

    return {
      success: true,
      message: 'Employees retrieved successfully',
      data: paginatedData,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getEmployeeById(employeeId: string, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const employee = await db.user.findUnique({ where: { id: employeeId }, select: USER_SELECT });
    if (!employee) return { success: false, message: 'Employee not found' };
    const formatted = {
      ...employee,
      role: (employee as any).roleRef?.name || (employee as any).role || '',
    };
    return { success: true, message: 'Employee retrieved successfully', data: formatted };
  }

  async updateEmployee(employeeId: string, data: UpdateEmployeeData, db: PrismaClient): Promise<ApiResponse<unknown>> {
    const existing = await db.user.findUnique({ where: { id: employeeId } });
    if (!existing) return { success: false, message: 'Employee not found' };

    if (data.managerId) {
      if (data.managerId === employeeId) {
        return { success: false, message: 'An employee cannot be their own manager' };
      }
      const hasCycle = await this.wouldCreateManagerCycle(employeeId, data.managerId, db);
      if (hasCycle) {
        return { success: false, message: 'This assignment would create a circular management chain' };
      }
    }

    let roleEnum = data.role;
    let roleId = data.roleId;

    if (roleId) {
      const roleModel = await db.role.findUnique({ where: { id: roleId } });
      if (roleModel) {
        roleEnum = roleModel.name as any;
      }
    } else if (roleEnum) {
      const roleModel = await db.role.findUnique({ where: { name: roleEnum } });
      if (roleModel) {
        roleId = roleModel.id;
      }
    }

    // Guardrail check: prevent deactivating or demoting the last active super admin
    if (data.isActive === false || roleId !== undefined) {
      const activeWillBe = data.isActive !== undefined ? data.isActive : (existing.isActive ?? true);
      const { GuardrailService } = require('./guardrailService');
      const guard = await GuardrailService.checkUserDeactivationOrRoleChange(
        employeeId,
        activeWillBe,
        roleId !== undefined ? roleId : existing.roleId,
        db
      );
      if (!guard.allowed) {
        return { success: false, message: guard.message || 'Action blocked by guardrails' };
      }
    }

    const updateData: Prisma.UserUpdateInput = {
      ...(data.firstName !== undefined && { firstName: data.firstName }),
      ...(data.lastName !== undefined && { lastName: data.lastName }),
      ...(data.email !== undefined && { email: data.email }),
      ...(roleId && { roleId: roleId }),
      ...(data.departmentId !== undefined && { departmentId: data.departmentId || null }),
      ...(data.positionId !== undefined && { positionId: data.positionId || null }),
      ...(data.phone !== undefined && { phone: data.phone }),
      ...(data.address !== undefined && { address: data.address }),
      ...(data.city !== undefined && { city: data.city }),
      ...(data.country !== undefined && { country: data.country }),
      ...(data.dateOfBirth && { dateOfBirth: new Date(data.dateOfBirth) }),
      ...(data.probationEndDate !== undefined && { probationEndDate: data.probationEndDate ? new Date(data.probationEndDate) : null }),
      ...(data.contractEndDate !== undefined && { contractEndDate: data.contractEndDate ? new Date(data.contractEndDate) : null }),
      ...(data.managerId !== undefined && { managerId: data.managerId }),
      ...(data.jobType && { jobType: data.jobType }),
      ...(data.employmentType && { employmentType: data.employmentType }),
      ...(data.workingHours && { workingHours: data.workingHours }),
      ...(data.basicSalary && { basicSalary: new Prisma.Decimal(data.basicSalary) }),
      ...(data.salary && { salary: new Prisma.Decimal(data.salary) }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      ...(data.emergencyContactName !== undefined && { emergencyContactName: data.emergencyContactName }),
      ...(data.emergencyContactPhone !== undefined && { emergencyContactPhone: data.emergencyContactPhone }),
      ...(data.emergencyContactRelation !== undefined && { emergencyContactRelation: data.emergencyContactRelation }),
      ...(data.biometricId !== undefined && { biometricId: data.biometricId || null }),
      ...(data.avatarUrl !== undefined && { avatarUrl: data.avatarUrl }),
    };

    // Keep the `currency` string in sync with the selected currency FK
    if (data.currencyId !== undefined) {
      const currencyFields = await this.resolveCurrencyFields(data.currencyId, db);
      Object.assign(updateData, currencyFields);
    }

    // ── Auto log career mobility if role/department changed ────────────────
    try {
      const { successionService } = await import('./successionService');
      await successionService.autoLogMobilityIfChanged(employeeId, data.positionId, data.departmentId, db);
    } catch (err) {
      console.warn('[employeeService] autoLogMobilityIfChanged failed:', err);
    }

    const updated = await db.user.update({ where: { id: employeeId }, data: updateData, select: USER_SELECT });

    // ── Explicit ROLE_CHANGE audit entry ─────────────────────────────────────
    const oldRoleModel = existing.roleId ? await db.role.findUnique({ where: { id: existing.roleId } }) : null;
    const oldRoleName = oldRoleModel?.name || (existing as any).role || '';
    if (roleEnum && oldRoleName !== roleEnum) {
      try {
        await (db as any).auditLog.create({
          data: {
            action: 'ROLE_CHANGE',
            entity: 'Employee',
            entityId: employeeId,
            userId: employeeId,
            oldValues: { role: oldRoleName },
            newValues: { role: roleEnum },
          },
        });
      } catch (err) {
        console.warn('[employeeService] ROLE_CHANGE audit failed:', err);
      }
    }

    // ── Audit Diffing ────────────────────────────────────────────────────────
    try {
      const { oldValues, newValues } = calculateDiff(existing, updateData);
      if (Object.keys(newValues).length > 0) {
        import('./auditService').then(({ auditService }) => {
          auditService.log(db, { userId: employeeId }, 'UPDATE', 'Employee', employeeId, oldValues, newValues).catch(() => null);
        });
      }
    } catch (err) {
      console.warn('[employeeService] Audit diff failed:', err);
    }

    if (data.allowances) {
      await db.salaryAllowance.updateMany({ where: { userId: employeeId }, data: { isActive: false } });
      if (data.allowances.length) {
        await db.salaryAllowance.createMany({
          data: data.allowances.map((a) => ({
            userId: employeeId,
            name: a.name,
            amount: new Prisma.Decimal(a.amount),
            isActive: true,
          })),
        });
      }
    }

    const formatted = {
      ...updated,
      role: (updated as any).roleRef?.name || (updated as any).role || '',
    };

    return { success: true, message: 'Employee updated successfully', data: formatted };
  }

  async deleteEmployee(employeeId: string, actor: DeleteEmployeeActor, db: PrismaClient): Promise<ApiResponse<null>> {
    const existing = await db.user.findUnique({
      where: { id: employeeId },
      include: { roleRef: { select: { isSuperAdmin: true } } }
    });
    if (!existing) return { success: false, message: 'Employee not found' };

    if (actor.userId === employeeId) {
      return { success: false, message: 'You cannot delete your own account.' };
    }

    // Guardrail Check: prevent deleting the last active super admin
    const { GuardrailService } = require('./guardrailService');
    const guard = await GuardrailService.checkUserDeactivationOrRoleChange(
      employeeId,
      false, // Deletion deactivates
      undefined,
      db
    );
    if (!guard.allowed) {
      return { success: false, message: guard.message || 'Action blocked by guardrails' };
    }

    if (!actor.isSuperAdmin && existing.roleRef?.isSuperAdmin) {
      return { success: false, message: 'Non-admin users cannot delete super admin accounts.' };
    }

    if (existing.roleRef?.isSuperAdmin) {
      const adminCount = await db.user.count({ where: { roleRef: { isSuperAdmin: true }, isActive: true } });
      if (adminCount <= 1) {
        return { success: false, message: 'Cannot delete the last admin. At least one admin must remain.' };
      }
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const deletedEmail = `deleted_${timestamp}_${existing.email}`;

    await db.user.update({ 
      where: { id: employeeId }, 
      data: { 
        isActive: false,
        email: deletedEmail
      } 
    });
    return { success: true, message: 'Employee deleted successfully' };
  }

  async importEmployees(csvData: string, db: PrismaClient): Promise<ApiResponse<{ count: number; errors: string[] }>> {
    const { parseCsv } = await import('../utils/csv');
    const rows = parseCsv(csvData);
    if (rows.length === 0) return { success: false, message: 'No valid data found in CSV' };

    let count = 0;
    const errors: string[] = [];

    for (const [index, row] of rows.entries()) {
      try {
        const email = row.email || row.Email;
        if (!email) {
          errors.push(`Row ${index + 1}: Missing email`);
          continue;
        }

        const existing = await db.user.findUnique({ where: { email } });
        if (existing) {
          errors.push(`Row ${index + 1}: Email ${email} already exists`);
          continue;
        }

        const firstName = row.firstName || row.FirstName || row['First Name'] || '';
        const lastName = row.lastName || row.LastName || row['Last Name'] || '';
        const role = (row.role || row.Role || 'EMPLOYEE').toUpperCase() as any;
        const departmentName = row.department || row.Department || '';
        const positionTitle = row.position || row.Position || '';
        const hireDateVal = (row.hireDate || row.HireDate || row['Hire Date']) as string;
        const hireDate = hireDateVal ? new Date(hireDateVal) : new Date();
        const probationEndDateVal = (row.probationEndDate || row.ProbationEndDate || row['Probation End Date']) as string;
        const probationEndDate = probationEndDateVal ? new Date(probationEndDateVal) : null;
        const contractEndDateVal = (row.contractEndDate || row.ContractEndDate || row['Contract End Date']) as string;
        const contractEndDate = contractEndDateVal ? new Date(contractEndDateVal) : null;

        // Find or create department
        let departmentId: string | undefined;
        if (departmentName) {
          let dept = await db.department.findFirst({ where: { name: departmentName } });
          if (!dept) {
            dept = await db.department.create({ data: { name: departmentName, isActive: true } });
          }
          departmentId = dept.id;
        }

        // Find or create position
        let positionId: string | undefined;
        if (positionTitle) {
          let pos = await db.position.findFirst({ where: { title: positionTitle, departmentId } });
          if (!pos) {
            pos = await db.position.create({ data: { title: positionTitle, departmentId, isActive: true } });
          }
          positionId = pos.id;
        }

        const tempPassword = randomBytes(8).toString('hex');
        const hashedPassword = await bcrypt.hash(tempPassword, 10);

        const targetRoleName = ['ADMIN', 'MANAGER', 'HR', 'EMPLOYEE'].includes(role) ? role : 'EMPLOYEE';
        const roleRecord = await db.role.findUnique({ where: { name: targetRoleName } });

        await db.user.create({
          data: {
            email,
            password: hashedPassword,
            firstName,
            lastName,
            roleId: roleRecord?.id || null,
            departmentId,
            positionId,
            hireDate,
            probationEndDate,
            contractEndDate,
            isActive: true,
          },
        });

        count++;
        
        // Log temp password for now (in production we'd send an email)
        console.log(`Imported ${email} with temp password: ${tempPassword}`);
      } catch (err: any) {
        errors.push(`Row ${index + 1}: ${err.message}`);
      }
    }

    return {
      success: true,
      message: `Successfully imported ${count} employees`,
      data: { count, errors },
    };
  }

  async getDepartments(db: PrismaClient): Promise<ApiResponse<unknown[]>> {
    const departments = await db.department.findMany({
      where: { isActive: true },
      select: { id: true, name: true, description: true },
      orderBy: { name: 'asc' },
    });
    return { success: true, message: 'Departments retrieved successfully', data: departments };
  }

  /** Cap prevents unbounded manager directory responses on large tenants. */
  private static readonly MANAGER_LIST_MAX = 2000;

  async getManagers(db: PrismaClient): Promise<ApiResponse<unknown[]>> {
    const managers = await db.user.findMany({
      where: {
        roleRef: {
          name: {
            in: ['ADMIN', 'MANAGER', 'HR'],
          },
        },
        isActive: true,
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        roleRef: {
          select: {
            name: true,
          },
        },
        department: { select: { id: true, name: true } },
      },
      orderBy: [{ roleRef: { name: 'asc' } }, { firstName: 'asc' }],
      take: EmployeeService.MANAGER_LIST_MAX,
    });
    const formatted = managers.map((user: any) => ({
      ...user,
      role: user.roleRef?.name || '',
    }));
    return { success: true, message: 'Managers retrieved successfully', data: formatted };
  }

  async getEmployeeAllowances(userId: string, db: PrismaClient): Promise<ApiResponse<unknown[]>> {
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) return { success: false, message: 'Employee not found' };
    const allowances = await db.salaryAllowance.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    return { success: true, message: 'Allowances retrieved successfully', data: allowances };
  }

  async addAllowance(
    userId: string,
    data: { name: string; amount: number },
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) return { success: false, message: 'Employee not found' };
    const allowance = await db.salaryAllowance.create({
      data: { userId, name: data.name.trim(), amount: new Prisma.Decimal(data.amount), isActive: true },
    });
    return { success: true, message: 'Allowance added successfully', data: allowance };
  }

  async updateAllowance(
    userId: string,
    allowanceId: string,
    data: { name?: string; amount?: number; isActive?: boolean },
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const existing = await db.salaryAllowance.findFirst({ where: { id: allowanceId, userId } });
    if (!existing) return { success: false, message: 'Allowance not found' };
    const allowance = await db.salaryAllowance.update({
      where: { id: allowanceId },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.amount !== undefined && { amount: new Prisma.Decimal(data.amount) }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      },
    });
    return { success: true, message: 'Allowance updated successfully', data: allowance };
  }

  async deleteAllowance(userId: string, allowanceId: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const existing = await db.salaryAllowance.findFirst({ where: { id: allowanceId, userId } });
    if (!existing) return { success: false, message: 'Allowance not found' };
    await db.salaryAllowance.delete({ where: { id: allowanceId } });
    return { success: true, message: 'Allowance deleted successfully' };
  }

  private async wouldCreateManagerCycle(employeeId: string, proposedManagerId: string, db: PrismaClient): Promise<boolean> {
    let cursor: string | null = proposedManagerId;
    const seen = new Set<string>();
    while (cursor && !seen.has(cursor)) {
      seen.add(cursor);
      const node: { managerId: string | null } | null = await db.user.findUnique({ where: { id: cursor }, select: { managerId: true } });
      if (!node) break;
      cursor = node.managerId;
      if (cursor === employeeId) return true;
    }
    return false;
  }

  /**
   * Resolve the currency FK into the fields persisted on the user.
   * Returns both `currencyId` and the in-sync `currency` (ISO code) so existing
   * consumers that read `user.currency` keep working. Invalid/empty ids are a no-op.
   */
  private async resolveCurrencyFields(
    currencyId: string | undefined | null,
    db: PrismaClient,
  ): Promise<{ currencyId: string; currency: string } | Record<string, never>> {
    if (!currencyId) return {};
    const currency = await db.currency.findUnique({ where: { id: currencyId } });
    if (!currency) return {};
    return { currencyId: currency.id, currency: currency.code };
  }

  private async createEmployeeLeaveBalances(userId: string, db: PrismaClient): Promise<void> {
    const leaveTypes = await db.leaveType.findMany({ where: { isActive: true } });
    if (!leaveTypes.length) return;

    const currentYear = new Date().getFullYear();
    await db.employeeLeaveBalance.createMany({
      data: leaveTypes.map((lt) => ({
        userId,
        leaveTypeId: lt.id,
        year: currentYear,
        totalDays: lt.maxDaysPerYear,
        usedDays: 0,
        remainingDays: lt.maxDaysPerYear,
        isActive: true,
      })),
      skipDuplicates: true,
    });
  }

  async getOrgChart(db: PrismaClient): Promise<ApiResponse<{ roots: OrgChartNode[] }>> {
    const users = await db.user.findMany({
      where: { isActive: true },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        managerId: true,
        department: { select: { name: true } },
        position: { select: { title: true } },
      },
    });

    const byId = new Map<string, OrgChartNode>();
    for (const u of users) {
      byId.set(u.id, {
        id: u.id,
        name: `${u.firstName} ${u.lastName}`.trim(),
        title: u.position?.title ?? null,
        departmentName: u.department?.name ?? null,
        managerId: u.managerId,
        children: [],
      });
    }

    const roots: OrgChartNode[] = [];
    for (const node of byId.values()) {
      if (node.managerId && byId.has(node.managerId)) {
        byId.get(node.managerId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }

    const sortTree = (n: OrgChartNode) => {
      n.children.sort((a, b) => a.name.localeCompare(b.name));
      n.children.forEach(sortTree);
    };
    roots.sort((a, b) => a.name.localeCompare(b.name));
    roots.forEach(sortTree);

    return { success: true, message: 'Organization chart', data: { roots } };
  }
}
