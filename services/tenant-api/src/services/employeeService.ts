import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { getOrganizationId } from './auditService';
import type { PermissionScope } from '../utils/permissionScope';

/* ────────────────────────────────────────────────────────────────────
   Employee service — new tenant schema (Employee model).
   List rows are flattened to the shape the tenant-web data table reads.
──────────────────────────────────────────────────────────────────── */

const EMPLOYEE_INCLUDE = {
  department: { select: { id: true, name: true } },
  manager: { select: { id: true, firstName: true, lastName: true } },
  user: { select: { id: true, email: true, status: true, dateOfBirth: true } },
} satisfies Prisma.EmployeeInclude;

type EmployeeWithRelations = Prisma.EmployeeGetPayload<{ include: typeof EMPLOYEE_INCLUDE }>;

export interface EmployeeRow {
  id: string;
  employeeNumber: string | null;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  /** department display name (denormalized) */
  department: string;
  departmentId: string | null;
  /** job title (frontend column key is `role`) */
  role: string;
  jobTitle: string;
  employmentType: string;
  status: string;
  location: string | null;
  manager: string | null;
  managerId: string | null;
  startDate: string;
  hireDate: string;
  endDate: string | null;
  birthday: string | null;
  /** annual salary in major currency units */
  salary: number | null;
  currency: string;
  bio: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  websiteUrl: string | null;
  address: string | null;
  userId: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export function toEmployeeRow(e: EmployeeWithRelations): EmployeeRow {
  return {
    id: e.id,
    employeeNumber: e.employeeNumber,
    name: `${e.firstName} ${e.lastName}`.trim(),
    firstName: e.firstName,
    lastName: e.lastName,
    email: e.email,
    phone: e.phone,
    avatarUrl: e.avatarUrl,
    department: e.department?.name ?? e.departmentName,
    departmentId: e.departmentId,
    role: e.jobTitle,
    jobTitle: e.jobTitle,
    employmentType: e.employmentType,
    status: e.status,
    location: e.location,
    manager: e.manager ? `${e.manager.firstName} ${e.manager.lastName}`.trim() : null,
    managerId: e.managerId,
    startDate: e.startDate.toISOString(),
    hireDate: e.startDate.toISOString(),
    endDate: e.endDate?.toISOString() ?? null,
    birthday: e.birthday ?? e.user?.dateOfBirth?.toISOString() ?? null,
    salary: e.salary !== null ? Math.round(e.salary / 100) : null,
    currency: e.currency,
    bio: e.bio,
    linkedinUrl: e.linkedinUrl,
    githubUrl: e.githubUrl,
    websiteUrl: e.websiteUrl,
    address: e.address,
    userId: e.userId,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
    deletedAt: e.deletedAt?.toISOString() ?? null,
  };
}

export interface EmployeeListFilters {
  search?: string;
  status?: string;
  departmentId?: string;
  department?: string;
  employmentType?: string;
}

export interface EmployeeViewer {
  employeeId: string | null;
  scope: PermissionScope;
}

export interface CreateEmployeeInput {
  firstName: string;
  lastName: string;
  email: string;
  jobTitle: string;
  phone?: string;
  departmentId?: string;
  /** department display name — resolved to departmentId when no id given */
  department?: string;
  employmentType?: string;
  status?: string;
  location?: string;
  address?: string;
  bio?: string;
  managerId?: string;
  startDate?: string;
  birthday?: string;
  /** annual salary in major currency units */
  salary?: number;
  currency?: string;
  avatarUrl?: string;
}

const UPDATABLE_FIELDS = [
  'firstName', 'lastName', 'email', 'phone', 'jobTitle', 'employmentType',
  'status', 'location', 'address', 'bio', 'linkedinUrl', 'githubUrl',
  'websiteUrl', 'birthday', 'currency', 'avatarUrl', 'employeeNumber',
] as const;

export class EmployeeService {
  async list(filters: EmployeeListFilters, viewer: EmployeeViewer, db: PrismaClient): Promise<EmployeeRow[]> {
    const where: Prisma.EmployeeWhereInput = { deletedAt: null };

    if (viewer.scope === 'own') {
      where.id = viewer.employeeId ?? '__none__';
    } else if (viewer.scope === 'team') {
      // Own record + direct reports
      where.OR = [
        { id: viewer.employeeId ?? '__none__' },
        { managerId: viewer.employeeId ?? '__none__' },
      ];
    }

    if (filters.status) where.status = filters.status;
    if (filters.employmentType) where.employmentType = filters.employmentType;
    if (filters.departmentId) where.departmentId = filters.departmentId;
    else if (filters.department) {
      where.departmentName = { in: filters.department.split(','), mode: 'insensitive' };
    }
    if (filters.search?.trim()) {
      const q = filters.search.trim();
      where.AND = [{
        OR: [
          { firstName: { contains: q, mode: 'insensitive' } },
          { lastName: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { jobTitle: { contains: q, mode: 'insensitive' } },
          { departmentName: { contains: q, mode: 'insensitive' } },
        ],
      }];
    }

    const employees = await db.employee.findMany({
      where,
      include: EMPLOYEE_INCLUDE,
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      take: 500,
    });
    return employees.map(toEmployeeRow);
  }

  async getById(id: string, viewer: EmployeeViewer, db: PrismaClient): Promise<EmployeeRow | null> {
    const e = await db.employee.findFirst({
      where: { id, deletedAt: null },
      include: EMPLOYEE_INCLUDE,
    });
    if (!e) return null;
    if (viewer.scope === 'own' && e.id !== viewer.employeeId) return null;
    if (viewer.scope === 'team' && e.id !== viewer.employeeId && e.managerId !== viewer.employeeId) return null;
    return toEmployeeRow(e);
  }

  private async resolveDepartment(
    input: { departmentId?: string; department?: string },
    db: PrismaClient,
  ): Promise<{ departmentId: string | null; departmentName: string }> {
    if (input.departmentId) {
      const dept = await db.department.findFirst({
        where: { id: input.departmentId, deletedAt: null },
        select: { id: true, name: true },
      });
      if (dept) return { departmentId: dept.id, departmentName: dept.name };
    }
    if (input.department) {
      const dept = await db.department.findFirst({
        where: { name: { equals: input.department, mode: 'insensitive' }, deletedAt: null },
        select: { id: true, name: true },
      });
      if (dept) return { departmentId: dept.id, departmentName: dept.name };
      return { departmentId: null, departmentName: input.department };
    }
    return { departmentId: null, departmentName: 'General' };
  }

  private async nextEmployeeNumber(db: PrismaClient): Promise<string> {
    const count = await db.employee.count();
    return `EMP-${String(count + 1).padStart(3, '0')}`;
  }

  async create(input: CreateEmployeeInput, db: PrismaClient): Promise<EmployeeRow> {
    if (!input.firstName?.trim() || !input.lastName?.trim()) throw new Error('First and last name are required');
    if (!input.email?.trim()) throw new Error('Email is required');
    if (!input.jobTitle?.trim()) throw new Error('Job title is required');

    const existing = await db.employee.findFirst({
      where: { email: { equals: input.email.trim(), mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (existing) throw new Error('An employee with this email already exists');

    if (input.managerId) {
      const manager = await db.employee.findFirst({ where: { id: input.managerId, deletedAt: null }, select: { id: true } });
      if (!manager) throw new Error('Manager not found');
    }

    const organizationId = await getOrganizationId(db);
    const { departmentId, departmentName } = await this.resolveDepartment(input, db);

    const employee = await db.employee.create({
      data: {
        organizationId,
        employeeNumber: await this.nextEmployeeNumber(db),
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        email: input.email.trim(),
        phone: input.phone,
        departmentId,
        departmentName,
        jobTitle: input.jobTitle.trim(),
        employmentType: input.employmentType ?? 'full-time',
        status: input.status ?? 'active',
        location: input.location,
        address: input.address,
        bio: input.bio,
        managerId: input.managerId,
        startDate: input.startDate ? new Date(input.startDate) : new Date(),
        birthday: input.birthday,
        salary: input.salary !== undefined && input.salary !== null ? Math.round(Number(input.salary) * 100) : undefined,
        currency: input.currency ?? 'USD',
        avatarUrl: input.avatarUrl,
      },
      include: EMPLOYEE_INCLUDE,
    });
    return toEmployeeRow(employee);
  }

  async update(id: string, patch: Record<string, unknown>, db: PrismaClient): Promise<EmployeeRow> {
    const existing = await db.employee.findUnique({ where: { id }, select: { id: true, deletedAt: true } });
    if (!existing) throw new Error('Employee not found');

    const data: Prisma.EmployeeUpdateInput = {};
    for (const field of UPDATABLE_FIELDS) {
      if (field in patch) (data as Record<string, unknown>)[field] = patch[field];
    }
    // Frontend column alias: role → jobTitle
    if (typeof patch.role === 'string' && patch.role.trim()) data.jobTitle = patch.role.trim();
    if (typeof patch.startDate === 'string') data.startDate = new Date(patch.startDate);
    if (typeof patch.hireDate === 'string') data.startDate = new Date(patch.hireDate);
    if (typeof patch.endDate === 'string') data.endDate = new Date(patch.endDate);
    if (patch.salary !== undefined) {
      data.salary = patch.salary === null ? null : Math.round(Number(patch.salary) * 100);
    }
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null; // restore
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date(); // archive alias

    if (patch.departmentId !== undefined || patch.department !== undefined) {
      const { departmentId, departmentName } = await this.resolveDepartment(
        { departmentId: patch.departmentId as string | undefined, department: patch.department as string | undefined },
        db,
      );
      data.department = departmentId ? { connect: { id: departmentId } } : { disconnect: true };
      data.departmentName = departmentName;
    }
    if (patch.managerId !== undefined) {
      data.manager = patch.managerId
        ? { connect: { id: patch.managerId as string } }
        : { disconnect: true };
    }

    const employee = await db.employee.update({ where: { id }, data, include: EMPLOYEE_INCLUDE });
    return toEmployeeRow(employee);
  }

  async softDelete(id: string, db: PrismaClient): Promise<void> {
    const existing = await db.employee.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Employee not found');
    await db.employee.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async duplicate(id: string, db: PrismaClient): Promise<EmployeeRow> {
    const src = await db.employee.findFirst({ where: { id, deletedAt: null } });
    if (!src) throw new Error('Employee not found');
    const copy = await db.employee.create({
      data: {
        organizationId: src.organizationId,
        employeeNumber: await this.nextEmployeeNumber(db),
        firstName: src.firstName,
        lastName: `${src.lastName} (copy)`,
        email: `copy+${Date.now()}.${src.email}`,
        phone: src.phone,
        departmentId: src.departmentId,
        departmentName: src.departmentName,
        jobTitle: src.jobTitle,
        employmentType: src.employmentType,
        status: 'onboarding',
        location: src.location,
        managerId: src.managerId,
        startDate: new Date(),
        salary: src.salary,
        currency: src.currency,
      },
      include: EMPLOYEE_INCLUDE,
    });
    return toEmployeeRow(copy);
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.employee.updateMany({ where: { id: { in: ids } }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.employee.updateMany({
      where: { id: { in: ids }, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return res.count;
  }
}

export const employeeService = new EmployeeService();
