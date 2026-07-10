import type { Prisma, PrismaClient, EmployeeStatus, EmploymentType } from '@prisma/tenant-client';
import type { PermissionScope } from '../utils/permissionScope';

/* ────────────────────────────────────────────────────────────────────
   Employee service — enterprise (workspace-scoped) schema.
   List rows are flattened to the shape the tenant-web data table reads.
   All queries are additionally scoped to workspaceId — that is the
   tenant-internal isolation boundary in the multi-workspace schema.
──────────────────────────────────────────────────────────────────── */

const EMPLOYEE_INCLUDE = {
  department: { select: { id: true, name: true } },
  position: { select: { id: true, name: true } },
  currency: { select: { id: true, code: true, symbol: true } },
  manager: { select: { id: true, firstName: true, lastName: true } },
  user: { select: { id: true, email: true, status: true } },
  // Current (open) compensation record — the payroll engine's source of
  // truth for pay. Employee.salary is a legacy fallback only; nothing in
  // the payroll flow writes to it once a real EmployeeCompensation exists.
  compensations: {
    where: { effectiveTo: null },
    select: { baseSalary: true, payFrequency: true, currency: { select: { code: true } } },
    take: 1,
  },
} satisfies Prisma.EmployeeInclude;

const PAY_PERIODS_PER_YEAR: Record<string, number> = {
  MONTHLY: 12,
  SEMI_MONTHLY: 24,
  BIWEEKLY: 26,
  WEEKLY: 52,
};

type EmployeeWithRelations = Prisma.EmployeeGetPayload<{ include: typeof EMPLOYEE_INCLUDE }>;

/** DB enum → UI token (matches the tenant-web STATUS_TONE/STATUS_LABEL keys). */
const STATUS_TO_ROW: Record<EmployeeStatus, string> = {
  ACTIVE: 'active',
  ON_LEAVE: 'on-leave',
  NOTICE: 'notice',
  OFFBOARDING: 'offboarding',
  TERMINATED: 'terminated',
};
const ROW_TO_STATUS: Record<string, EmployeeStatus> = {
  active: 'ACTIVE',
  'on-leave': 'ON_LEAVE',
  on_leave: 'ON_LEAVE',
  notice: 'NOTICE',
  offboarding: 'OFFBOARDING',
  terminated: 'TERMINATED',
};

function normalizeStatus(input: unknown): EmployeeStatus {
  if (typeof input !== 'string' || !input.trim()) return 'ACTIVE';
  const upper = input.trim().toUpperCase().replace(/-/g, '_');
  if (['ACTIVE', 'ON_LEAVE', 'NOTICE', 'OFFBOARDING', 'TERMINATED'].includes(upper)) {
    return upper as EmployeeStatus;
  }
  return ROW_TO_STATUS[input.trim().toLowerCase()] ?? 'ACTIVE';
}

function normalizeEmploymentType(input: unknown): EmploymentType {
  if (typeof input !== 'string' || !input.trim()) return 'FULL_TIME';
  const upper = input.trim().toUpperCase().replace(/-/g, '_');
  if (['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'].includes(upper)) {
    return upper as EmploymentType;
  }
  return 'FULL_TIME';
}

export interface EmployeeRow {
  id: string;
  employeeNumber: string | null;
  name: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  /** department display name (resolved from the relation) */
  department: string;
  departmentId: string | null;
  position: string | null;
  positionId: string | null;
  /** job title (frontend column key is `role`) */
  role: string;
  jobTitle: string;
  employmentType: EmploymentType;
  status: string;
  workingHours: number;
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
  currencyId: string | null;
  bankAccountNumber: string | null;
  bankName: string | null;
  bankBranchCode: string | null;
  bio: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  websiteUrl: string | null;
  address: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
  userId: string | null;
  membershipId: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function resolveAnnualSalary(e: EmployeeWithRelations): { salary: number | null; currency: string | null } {
  const comp = e.compensations[0];
  if (comp) {
    const periods = PAY_PERIODS_PER_YEAR[comp.payFrequency] ?? 12;
    return { salary: Math.round((comp.baseSalary * periods) / 100), currency: comp.currency?.code ?? null };
  }
  if (e.salary !== null) return { salary: Math.round(e.salary / 100), currency: null };
  return { salary: null, currency: null };
}

export function toEmployeeRow(e: EmployeeWithRelations): EmployeeRow {
  const resolvedSalary = resolveAnnualSalary(e);
  return {
    id: e.id,
    employeeNumber: e.employeeNumber,
    name: `${e.firstName} ${e.lastName}`.trim(),
    firstName: e.firstName,
    lastName: e.lastName,
    email: e.email,
    phone: e.phone,
    avatarUrl: e.avatarUrl,
    department: e.department?.name ?? 'Unassigned',
    departmentId: e.departmentId,
    position: e.position?.name ?? null,
    positionId: e.positionId,
    role: e.jobTitle,
    jobTitle: e.jobTitle,
    employmentType: e.employmentType,
    status: STATUS_TO_ROW[e.status],
    workingHours: e.workingHours,
    location: e.location,
    manager: e.manager ? `${e.manager.firstName} ${e.manager.lastName}`.trim() : null,
    managerId: e.managerId,
    startDate: e.startDate.toISOString(),
    hireDate: e.startDate.toISOString(),
    endDate: e.endDate?.toISOString() ?? null,
    birthday: e.dateOfBirth?.toISOString() ?? null,
    salary: resolvedSalary.salary,
    currency: resolvedSalary.currency ?? e.currency?.code ?? 'USD',
    currencyId: e.currencyId,
    bankAccountNumber: e.bankAccountNumber,
    bankName: e.bankName,
    bankBranchCode: e.bankBranchCode,
    bio: e.bio,
    linkedinUrl: e.linkedinUrl,
    githubUrl: e.githubUrl,
    websiteUrl: e.websiteUrl,
    address: e.address,
    emergencyContactName: e.emergencyContactName,
    emergencyContactPhone: e.emergencyContactPhone,
    emergencyContactRelation: e.emergencyContactRelation,
    userId: e.userId,
    membershipId: e.membershipId,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
    deletedAt: e.deletedAt?.toISOString() ?? null,
  };
}

export interface BulkImportReport {
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: { row: number; email?: string; message: string }[];
}

export interface EmployeeListFilters {
  search?: string;
  status?: string;
  departmentId?: string;
  department?: string;
  employmentType?: string;
  /** direct reports of the given employee — powers the "My Team" view */
  managerId?: string;
}

export interface EmployeeViewer {
  employeeId: string | null;
  departmentId: string | null;
  scope: PermissionScope;
}

export interface CreateEmployeeInput {
  firstName: string;
  lastName: string;
  email: string;
  jobTitle: string;
  phone: string;
  departmentId?: string;
  /** department display name — resolved to departmentId when no id given */
  department?: string;
  positionId?: string;
  employmentType?: string;
  status?: string;
  workingHours?: number;
  location: string;
  address?: string;
  bio?: string;
  managerId?: string;
  startDate?: string;
  dateOfBirth?: string;
  endDate?: string;
  /** annual salary in major currency units */
  salary: number;
  currencyId?: string;
  /** currency code (e.g. "USD") — resolved to currencyId when no id given */
  currency?: string;
  bankAccountNumber?: string;
  bankName?: string;
  bankBranchCode?: string;
  avatarUrl?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  websiteUrl?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  userId?: string;
  membershipId?: string;
}

const UPDATABLE_FIELDS = [
  'firstName', 'lastName', 'email', 'phone', 'jobTitle', 'workingHours',
  'location', 'address', 'bio', 'linkedinUrl', 'githubUrl',
  'websiteUrl', 'avatarUrl', 'employeeNumber', 'bankAccountNumber',
  'bankName', 'bankBranchCode', 'emergencyContactName',
  'emergencyContactPhone', 'emergencyContactRelation',
] as const;

export class EmployeeService {
  async list(
    filters: EmployeeListFilters,
    viewer: EmployeeViewer,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<EmployeeRow[]> {
    const where: Prisma.EmployeeWhereInput = { workspaceId, deletedAt: null };

    if (viewer.scope === 'own') {
      where.id = viewer.employeeId ?? '__none__';
    } else if (viewer.scope === 'team') {
      // Own record + direct reports
      where.OR = [
        { id: viewer.employeeId ?? '__none__' },
        { managerId: viewer.employeeId ?? '__none__' },
      ];
    } else if (viewer.scope === 'department') {
      where.OR = [
        { id: viewer.employeeId ?? '__none__' },
        { departmentId: viewer.departmentId ?? '__none__' },
      ];
    }

    if (filters.status) where.status = normalizeStatus(filters.status);
    if (filters.employmentType) where.employmentType = normalizeEmploymentType(filters.employmentType);
    if (filters.managerId) where.managerId = filters.managerId;
    if (filters.departmentId) {
      where.departmentId = filters.departmentId;
    } else if (filters.department) {
      where.department = { is: { name: { in: filters.department.split(','), mode: 'insensitive' } } };
    }
    if (filters.search?.trim()) {
      const q = filters.search.trim();
      where.AND = [{
        OR: [
          { firstName: { contains: q, mode: 'insensitive' } },
          { lastName: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { jobTitle: { contains: q, mode: 'insensitive' } },
          { department: { is: { name: { contains: q, mode: 'insensitive' } } } },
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

  async getById(
    id: string,
    viewer: EmployeeViewer,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<EmployeeRow | null> {
    const e = await db.employee.findFirst({
      where: { id, workspaceId, deletedAt: null },
      include: EMPLOYEE_INCLUDE,
    });
    if (!e) return null;
    if (viewer.scope === 'own' && e.id !== viewer.employeeId) return null;
    if (viewer.scope === 'team' && e.id !== viewer.employeeId && e.managerId !== viewer.employeeId) return null;
    if (
      viewer.scope === 'department' &&
      e.id !== viewer.employeeId &&
      (!viewer.departmentId || e.departmentId !== viewer.departmentId)
    ) {
      return null;
    }
    return toEmployeeRow(e);
  }

  private async resolveDepartment(
    workspaceId: string,
    input: { departmentId?: string; department?: string },
    db: PrismaClient,
  ): Promise<string | null> {
    if (input.departmentId) {
      const dept = await db.department.findFirst({
        where: { id: input.departmentId, workspaceId, deletedAt: null },
        select: { id: true },
      });
      if (dept) return dept.id;
    }
    if (input.department) {
      const dept = await db.department.findFirst({
        where: { name: { equals: input.department, mode: 'insensitive' }, workspaceId, deletedAt: null },
        select: { id: true },
      });
      if (dept) return dept.id;
    }
    return null;
  }

  private async resolvePosition(positionId: string | undefined, db: PrismaClient): Promise<string | null> {
    if (!positionId) return null;
    const position = await db.position.findFirst({ where: { id: positionId, deletedAt: null }, select: { id: true } });
    return position?.id ?? null;
  }

  private async resolveCurrency(
    input: { currencyId?: string; currency?: string },
    db: PrismaClient,
  ): Promise<string | null> {
    if (input.currencyId) {
      const currency = await db.currency.findFirst({ where: { id: input.currencyId, deletedAt: null }, select: { id: true } });
      if (currency) return currency.id;
    }
    if (input.currency) {
      const currency = await db.currency.findFirst({
        where: { code: { equals: input.currency, mode: 'insensitive' }, deletedAt: null },
        select: { id: true },
      });
      if (currency) return currency.id;
    }
    return null;
  }

  /** Resolves a manager id to a real, in-workspace employee — returns null (silently) when invalid. */
  private async resolveManager(
    workspaceId: string,
    managerId: string | undefined,
    db: PrismaClient,
  ): Promise<string | null> {
    if (!managerId) return null;
    const manager = await db.employee.findFirst({
      where: { id: managerId, workspaceId, deletedAt: null },
      select: { id: true },
    });
    return manager?.id ?? null;
  }

  private async nextEmployeeNumber(workspaceId: string, db: PrismaClient): Promise<string> {
    const count = await db.employee.count({ where: { workspaceId } });
    return `EMP-${String(count + 1).padStart(3, '0')}`;
  }

  async create(input: CreateEmployeeInput, workspaceId: string, db: PrismaClient): Promise<EmployeeRow> {
    if (!input.firstName?.trim() || !input.lastName?.trim()) throw new Error('First and last name are required');
    if (!input.email?.trim()) throw new Error('Email is required');
    if (!input.jobTitle?.trim()) throw new Error('Job title is required');
    if (!input.phone?.trim()) throw new Error('Phone is required');
    if (!input.location?.trim()) throw new Error('Location is required');
    if (!input.departmentId && !input.department) throw new Error('Department is required');
    if (input.salary === undefined || input.salary === null || Number.isNaN(Number(input.salary))) {
      throw new Error('Salary is required');
    }

    const existing = await db.employee.findFirst({
      where: { workspaceId, email: { equals: input.email.trim(), mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (existing) throw new Error('An employee with this email already exists');

    const [departmentId, positionId, currencyId, managerId] = await Promise.all([
      this.resolveDepartment(workspaceId, input, db),
      this.resolvePosition(input.positionId, db),
      this.resolveCurrency(input, db),
      this.resolveManager(workspaceId, input.managerId, db),
    ]);
    if (!departmentId) throw new Error('Department not found');

    const employee = await db.employee.create({
      data: {
        workspaceId,
        userId: input.userId,
        membershipId: input.membershipId,
        employeeNumber: await this.nextEmployeeNumber(workspaceId, db),
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        departmentId,
        positionId,
        jobTitle: input.jobTitle.trim(),
        employmentType: normalizeEmploymentType(input.employmentType),
        status: normalizeStatus(input.status),
        workingHours: input.workingHours ?? 40,
        location: input.location.trim(),
        address: input.address,
        bio: input.bio,
        managerId,
        startDate: input.startDate ? new Date(input.startDate) : new Date(),
        endDate: input.endDate ? new Date(input.endDate) : undefined,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : undefined,
        salary: Math.round(Number(input.salary) * 100),
        currencyId,
        bankAccountNumber: input.bankAccountNumber,
        bankName: input.bankName,
        bankBranchCode: input.bankBranchCode,
        avatarUrl: input.avatarUrl,
        linkedinUrl: input.linkedinUrl,
        githubUrl: input.githubUrl,
        websiteUrl: input.websiteUrl,
        emergencyContactName: input.emergencyContactName,
        emergencyContactPhone: input.emergencyContactPhone,
        emergencyContactRelation: input.emergencyContactRelation,
      },
      include: EMPLOYEE_INCLUDE,
    });
    return toEmployeeRow(employee);
  }

  async update(
    id: string,
    patch: Record<string, unknown>,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<EmployeeRow> {
    const existing = await db.employee.findFirst({
      where: { id, workspaceId },
      select: { id: true, deletedAt: true },
    });
    if (!existing) throw new Error('Employee not found');

    if ('phone' in patch && !String(patch.phone ?? '').trim()) throw new Error('Phone is required');
    if ('location' in patch && !String(patch.location ?? '').trim()) throw new Error('Location is required');

    const data: Prisma.EmployeeUpdateInput = {};
    for (const field of UPDATABLE_FIELDS) {
      if (field in patch) (data as Record<string, unknown>)[field] = patch[field];
    }
    // Frontend column alias: role → jobTitle
    if (typeof patch.role === 'string' && patch.role.trim()) data.jobTitle = patch.role.trim();
    if (patch.status !== undefined) data.status = normalizeStatus(patch.status);
    if (patch.employmentType !== undefined) data.employmentType = normalizeEmploymentType(patch.employmentType);
    if (typeof patch.startDate === 'string') data.startDate = patch.startDate ? new Date(patch.startDate) : undefined;
    if (typeof patch.hireDate === 'string') data.startDate = patch.hireDate ? new Date(patch.hireDate) : undefined;
    if (patch.endDate !== undefined) data.endDate = patch.endDate ? new Date(patch.endDate as string) : null;
    if (typeof patch.dateOfBirth === 'string') data.dateOfBirth = patch.dateOfBirth ? new Date(patch.dateOfBirth) : null;
    else if (typeof patch.birthday === 'string') data.dateOfBirth = patch.birthday ? new Date(patch.birthday) : null;
    if (patch.salary !== undefined) {
      if (patch.salary === null || Number.isNaN(Number(patch.salary))) throw new Error('Salary is required');
      data.salary = Math.round(Number(patch.salary) * 100);
    }
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null; // restore
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date(); // archive alias

    if (patch.departmentId !== undefined || patch.department !== undefined) {
      const departmentId = await this.resolveDepartment(
        workspaceId,
        { departmentId: patch.departmentId as string | undefined, department: patch.department as string | undefined },
        db,
      );
      if (!departmentId) throw new Error('Department not found');
      data.department = { connect: { id: departmentId } };
    }
    if (patch.positionId !== undefined) {
      const positionId = await this.resolvePosition(patch.positionId as string | undefined, db);
      data.position = positionId ? { connect: { id: positionId } } : { disconnect: true };
    }
    if (patch.currencyId !== undefined || patch.currency !== undefined) {
      const currencyId = await this.resolveCurrency(
        { currencyId: patch.currencyId as string | undefined, currency: patch.currency as string | undefined },
        db,
      );
      data.currency = currencyId ? { connect: { id: currencyId } } : { disconnect: true };
    }
    if (patch.managerId !== undefined) {
      if (patch.managerId === id) throw new Error('An employee cannot be their own manager');
      const managerId = await this.resolveManager(workspaceId, patch.managerId as string | undefined, db);
      data.manager = managerId ? { connect: { id: managerId } } : { disconnect: true };
    }

    const employee = await db.employee.update({ where: { id }, data, include: EMPLOYEE_INCLUDE });
    return toEmployeeRow(employee);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.employee.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Employee not found');
    await db.employee.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async duplicate(id: string, workspaceId: string, db: PrismaClient): Promise<EmployeeRow> {
    const src = await db.employee.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!src) throw new Error('Employee not found');
    const copy = await db.employee.create({
      data: {
        workspaceId,
        employeeNumber: await this.nextEmployeeNumber(workspaceId, db),
        firstName: src.firstName,
        lastName: `${src.lastName} (copy)`,
        email: `copy+${Date.now()}.${src.email}`,
        phone: src.phone,
        departmentId: src.departmentId,
        positionId: src.positionId,
        jobTitle: src.jobTitle,
        employmentType: src.employmentType,
        status: 'ACTIVE',
        workingHours: src.workingHours,
        location: src.location,
        managerId: src.managerId,
        startDate: new Date(),
        salary: src.salary,
        currencyId: src.currencyId,
      },
      include: EMPLOYEE_INCLUDE,
    });
    return toEmployeeRow(copy);
  }

  /**
   * Bulk import employees from a parsed spreadsheet (CSV/Excel).
   * Each row is processed independently — a single bad row never aborts the
   * batch. When `updateExisting` is set, a row whose email matches an existing
   * (non-deleted) employee updates that record instead of creating a new one;
   * otherwise such rows are skipped. Returns a per-row report.
   */
  async bulkImport(
    rows: CreateEmployeeInput[],
    options: { updateExisting?: boolean },
    workspaceId: string,
    db: PrismaClient,
  ): Promise<BulkImportReport> {
    const report: BulkImportReport = { created: 0, updated: 0, skipped: 0, failed: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      // rowNumber is 1-based and offset by the header row, matching what the
      // user sees in their spreadsheet (row 1 = header, first data row = 2).
      const rowNumber = i + 2;
      try {
        const email = row.email?.trim();
        if (!email) throw new Error('Email is required');

        const existing = await db.employee.findFirst({
          where: { workspaceId, email: { equals: email, mode: 'insensitive' }, deletedAt: null },
          select: { id: true },
        });

        if (existing) {
          if (!options.updateExisting) {
            report.skipped++;
            continue;
          }
          await this.update(existing.id, row as unknown as Record<string, unknown>, workspaceId, db);
          report.updated++;
        } else {
          await this.create(row, workspaceId, db);
          report.created++;
        }
      } catch (error) {
        report.failed++;
        report.errors.push({
          row: rowNumber,
          email: typeof row.email === 'string' ? row.email : undefined,
          message: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return report;
  }

  async bulkAction(
    ids: string[],
    action: 'delete' | 'archive' | 'restore',
    workspaceId: string,
    db: PrismaClient,
  ): Promise<number> {
    if (action === 'restore') {
      const res = await db.employee.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.employee.updateMany({
      where: { id: { in: ids }, workspaceId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return res.count;
  }
}

export const employeeService = new EmployeeService();
