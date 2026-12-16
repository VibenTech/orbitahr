import { REAL_STAFF } from '../utils/placeholderOwner';
import type { Prisma, PrismaClient, EmployeeStatus, EmploymentType, JobType } from '@prisma/tenant-client';
import bcrypt from 'bcryptjs';
import type { PermissionScope } from '../utils/permissionScope';
import { invalidateEffectivePermissions } from '../utils/effectivePermissions';
import { withSeatLimit } from '../utils/seatLimit';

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
  user: {
    select: {
      id: true,
      email: true,
      status: true,
      // Current active role assignment (org-wide or this workspace) — one active
      // role per user, enforced by roleService.assign(). Powers the wizard's
      // Role field prefill in edit mode.
      roleAssignments: { select: { roleId: true }, take: 1, orderBy: { createdAt: 'desc' } },
    },
  },
  // Current (open) compensation record — the payroll engine's source of
  // truth for pay. Employee.salary is a legacy fallback only; nothing in
  // the payroll flow writes to it once a real EmployeeCompensation exists.
  compensations: {
    where: { effectiveTo: null },
    select: { baseSalary: true, payFrequency: true, currency: { select: { code: true, symbol: true } } },
    take: 1,
  },
} satisfies Prisma.EmployeeInclude;

/** Deliberately permissive — a format sanity check, not an RFC 5322 parser.
 *  Its job is to stop "not-an-email" reaching the User login record. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PAY_PERIODS_PER_YEAR: Record<string, number> = {
  MONTHLY: 12,
  SEMI_MONTHLY: 24,
  BIWEEKLY: 26,
  WEEKLY: 52,
};

type EmployeeWithRelations = Prisma.EmployeeGetPayload<{ include: typeof EMPLOYEE_INCLUDE }>;

/** DB enum → UI token (matches the tenant-web STATUS_TONE/STATUS_LABEL keys). */
const STATUS_TO_ROW: Record<EmployeeStatus, string> = {
  ONBOARDING: 'onboarding',
  ACTIVE: 'active',
  ON_LEAVE: 'on-leave',
  NOTICE: 'notice',
  OFFBOARDING: 'offboarding',
  TERMINATED: 'terminated',
};
const ROW_TO_STATUS: Record<string, EmployeeStatus> = {
  onboarding: 'ONBOARDING',
  active: 'ACTIVE',
  'on-leave': 'ON_LEAVE',
  on_leave: 'ON_LEAVE',
  notice: 'NOTICE',
  offboarding: 'OFFBOARDING',
  terminated: 'TERMINATED',
};

const EMPLOYEE_STATUSES: EmployeeStatus[] = [
  'ONBOARDING', 'ACTIVE', 'ON_LEAVE', 'NOTICE', 'OFFBOARDING', 'TERMINATED',
];

function normalizeStatus(input: unknown): EmployeeStatus {
  if (typeof input !== 'string' || !input.trim()) return 'ACTIVE';
  const upper = input.trim().toUpperCase().replace(/-/g, '_');
  if ((EMPLOYEE_STATUSES as string[]).includes(upper)) {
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

/** Work mode (onsite/remote/hybrid). Unlike status/employmentType this has no
 *  sensible default — an unset value stays null rather than guessing "onsite". */
function normalizeJobType(input: unknown): JobType | null {
  if (typeof input !== 'string' || !input.trim()) return null;
  const upper = input.trim().toUpperCase().replace(/-/g, '_');
  return ['ONSITE', 'REMOTE', 'HYBRID'].includes(upper) ? (upper as JobType) : null;
}

/** Parses a date-ish input, rejecting garbage rather than storing `Invalid Date`. */
function parseDate(input: unknown, field: string): Date {
  const d = new Date(input as string);
  if (Number.isNaN(d.getTime())) throw new Error(`${field} is not a valid date`);
  return d;
}

/** Strips time-of-day from a Date, leaving only the calendar day. Used for
 *  date-only comparisons (DOB before today, start after DOB, etc.). */
function dateOnly(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Validates employee date relationships: DOB ≤ today; startDate > DOB (when
 *  both present); probationEndDate ≥ startDate; contractEndDate ≥ startDate.
 *  No minimum age. No probation-vs-contract rule. Future start dates allowed. */
export function validateEmployeeDates(
  dates: {
    dateOfBirth?: Date | null;
    startDate?: Date | null;
    probationEndDate?: Date | null;
    contractEndDate?: Date | null;
  },
  now: Date = new Date(),
): void {
  const today = dateOnly(now);
  const dob = dates.dateOfBirth ? dateOnly(dates.dateOfBirth) : null;
  const start = dates.startDate ? dateOnly(dates.startDate) : null;
  const probEnd = dates.probationEndDate ? dateOnly(dates.probationEndDate) : null;
  const contEnd = dates.contractEndDate ? dateOnly(dates.contractEndDate) : null;

  if (dob && dob > today) {
    throw new Error('Date of birth cannot be in the future');
  }
  if (dob && start && start <= dob) {
    throw new Error('Start date must be after date of birth');
  }
  if (start && probEnd && probEnd < start) {
    throw new Error('Probation end date must be on or after start date');
  }
  if (start && contEnd && contEnd < start) {
    throw new Error('Contract end date must be on or after start date');
  }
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
  /** work mode — ONSITE | REMOTE | HYBRID */
  jobType: JobType | null;
  status: string;
  workingHours: number;
  /** work location shown in the directory — NOT the home address */
  location: string | null;
  city: string | null;
  country: string | null;
  manager: string | null;
  managerId: string | null;
  startDate: string;
  hireDate: string;
  endDate: string | null;
  probationEndDate: string | null;
  contractEndDate: string | null;
  birthday: string | null;
  /** Alias of `birthday` under the form field's name, so the edit sheet
   *  prefills the "Date of birth" field (which is keyed `dateOfBirth`). */
  dateOfBirth: string | null;
  /** annual salary in major currency units */
  salary: number | null;
  /** base salary per pay period in major currency units */
  basicSalary: number | null;
  currency: string;
  currencySymbol: string;
  currencyId: string | null;
  bankAccountNumber: string | null;
  bankName: string | null;
  bankBranchCode: string | null;
  bio: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  websiteUrl: string | null;
  /** private home address — governed by the sensitive "address" catalog field */
  address: string | null;
  biometricId: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelation: string | null;
  userId: string | null;
  membershipId: string | null;
  /** Currently assigned RBAC role, if the linked user has one. */
  roleId: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function resolveAnnualSalary(
  e: EmployeeWithRelations,
): { salary: number | null; basicSalary: number | null; currency: string | null; symbol: string | null } {
  const comp = e.compensations[0];
  if (comp) {
    const periods = PAY_PERIODS_PER_YEAR[comp.payFrequency] ?? 12;
    return {
      salary: Math.round((comp.baseSalary * periods) / 100),
      basicSalary: Math.round(comp.baseSalary / 100),
      currency: comp.currency?.code ?? null,
      symbol: comp.currency?.symbol ?? null,
    };
  }
  // Legacy Employee.salary is annual cents; derive a monthly base from it.
  if (e.salary !== null) {
    return {
      salary: Math.round(e.salary / 100),
      basicSalary: Math.round(e.salary / 100 / 12),
      currency: null,
      symbol: null,
    };
  }
  return { salary: null, basicSalary: null, currency: null, symbol: null };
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
    jobType: e.jobType,
    status: STATUS_TO_ROW[e.status],
    workingHours: e.workingHours,
    location: e.location,
    city: e.city,
    country: e.country,
    manager: e.manager ? `${e.manager.firstName} ${e.manager.lastName}`.trim() : null,
    managerId: e.managerId,
    startDate: e.startDate.toISOString(),
    hireDate: e.startDate.toISOString(),
    endDate: e.endDate?.toISOString() ?? null,
    probationEndDate: e.probationEndDate?.toISOString() ?? null,
    contractEndDate: e.contractEndDate?.toISOString() ?? null,
    birthday: e.dateOfBirth?.toISOString() ?? null,
    dateOfBirth: e.dateOfBirth?.toISOString() ?? null,
    salary: resolvedSalary.salary,
    basicSalary: resolvedSalary.basicSalary,
    currency: resolvedSalary.currency ?? e.currency?.code ?? 'USD',
    currencySymbol: resolvedSalary.symbol ?? e.currency?.symbol ?? '$',
    currencyId: e.currencyId,
    bankAccountNumber: e.bankAccountNumber,
    bankName: e.bankName,
    bankBranchCode: e.bankBranchCode,
    bio: e.bio,
    linkedinUrl: e.linkedinUrl,
    githubUrl: e.githubUrl,
    websiteUrl: e.websiteUrl,
    address: e.address,
    biometricId: e.biometricId,
    emergencyContactName: e.emergencyContactName,
    emergencyContactPhone: e.emergencyContactPhone,
    emergencyContactRelation: e.emergencyContactRelation,
    userId: e.userId,
    membershipId: e.membershipId,
    roleId: e.user?.roleAssignments[0]?.roleId ?? null,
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
  /** 1-based page number */
  page?: number;
  /** rows per page (clamped to MAX_PAGE_SIZE) */
  limit?: number;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface EmployeeListResult {
  rows: EmployeeRow[];
  pagination: Pagination;
}

/** Unchanged from the pre-pagination behaviour, so callers that don't pass
 *  page/limit (org chart, manager pickers, direct reports) keep the same rows.
 *  The difference is that `pagination.total` now tells the caller when the
 *  page it got is not the whole set, instead of truncating silently. */
const DEFAULT_PAGE_SIZE = 500;
const MAX_PAGE_SIZE = 500;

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
  /** work mode — ONSITE | REMOTE | HYBRID */
  jobType?: string;
  status?: string;
  workingHours?: number;
  /** work location shown in the directory (e.g. "San Francisco, US") */
  location: string;
  city?: string;
  country?: string;
  /** private home address */
  address?: string;
  bio?: string;
  managerId?: string;
  startDate?: string;
  dateOfBirth?: string;
  endDate?: string;
  probationEndDate?: string;
  contractEndDate?: string;
  /** annual salary in major currency units — omit to create the employee with
   *  no compensation on file (payroll runs will skip them) */
  salary?: number | null;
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
  biometricId?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelation?: string;
  userId?: string;
  membershipId?: string;
  /** Initial login password. Omit to create an INVITED account with no password yet. */
  password?: string;
  /** Whether to create/link a login account for this employee. Defaults to true. */
  createLogin?: boolean;
}

const UPDATABLE_FIELDS = [
  'firstName', 'lastName', 'email', 'phone', 'jobTitle', 'workingHours',
  'location', 'city', 'country', 'address', 'bio', 'linkedinUrl', 'githubUrl',
  'websiteUrl', 'avatarUrl', 'employeeNumber', 'bankAccountNumber',
  'bankName', 'bankBranchCode', 'biometricId', 'emergencyContactName',
  'emergencyContactPhone', 'emergencyContactRelation',
] as const;

/** Pay frequency the wizard's monthly "basic salary" implies, and the divisor
 *  used to derive it back out of the annual figure the form submits. */
const DEFAULT_PAY_FREQUENCY = 'MONTHLY';

/** Whether a record falls inside the viewer's own employee scope. */
export function isWithinEmployeeScope(
  e: { id: string; managerId: string | null; departmentId: string | null },
  viewer: EmployeeViewer,
): boolean {
  if (viewer.scope === 'all') return true;
  if (viewer.employeeId && e.id === viewer.employeeId) return true;
  if (viewer.scope === 'team') return !!viewer.employeeId && e.managerId === viewer.employeeId;
  if (viewer.scope === 'department') return !!viewer.departmentId && e.departmentId === viewer.departmentId;
  return false;
}

/** All that org-chart access reveals about a colleague. An allowlist, so a new
 *  field on EmployeeRow stays private until it is added here. */
const DIRECTORY_FIELDS = [
  'id', 'employeeNumber', 'name', 'firstName', 'lastName', 'email', 'avatarUrl',
  'department', 'departmentId', 'position', 'positionId', 'role', 'jobTitle',
  'status', 'manager', 'managerId', 'userId', 'membershipId',
] as const satisfies readonly (keyof EmployeeRow)[];

export function toDirectoryRow(row: Partial<EmployeeRow>): Partial<EmployeeRow> {
  return Object.fromEntries(DIRECTORY_FIELDS.filter((key) => key in row).map((key) => [key, row[key]]));
}

/** Which employees fall within a viewer's reach. */
export function employeeScopeWhere(viewer: EmployeeViewer): Prisma.EmployeeWhereInput {
  const self = { id: viewer.employeeId ?? '__none__' };
  if (viewer.scope === 'own') return self;
  if (viewer.scope === 'team') return { OR: [self, { managerId: viewer.employeeId ?? '__none__' }] };
  if (viewer.scope === 'department') return { OR: [self, { departmentId: viewer.departmentId ?? '__none__' }] };
  return {};
}

export class EmployeeService {
  async list(
    filters: EmployeeListFilters,
    viewer: EmployeeViewer,
    /** The viewer's `employee:view` reach; `viewer` may be wider for a directory-only listing. */
    recordViewer: EmployeeViewer,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<EmployeeListResult> {
    const and: Prisma.EmployeeWhereInput[] = [employeeScopeWhere(viewer)];
    // Who has left is only for those who may see the person's record.
    if (recordViewer.scope !== 'all') and.push({ OR: [{ status: { not: 'TERMINATED' } }, employeeScopeWhere(recordViewer)] });
    const where: Prisma.EmployeeWhereInput = { workspaceId, deletedAt: null, AND: and, ...REAL_STAFF };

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
      and.push({
        OR: [
          { firstName: { contains: q, mode: 'insensitive' } },
          { lastName: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { jobTitle: { contains: q, mode: 'insensitive' } },
          { department: { is: { name: { contains: q, mode: 'insensitive' } } } },
        ],
      });
    }

    const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.trunc(filters.limit ?? DEFAULT_PAGE_SIZE)));
    const page = Math.max(1, Math.trunc(filters.page ?? 1));

    const [total, employees] = await Promise.all([
      db.employee.count({ where }),
      db.employee.findMany({
        where,
        include: EMPLOYEE_INCLUDE,
        orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      rows: employees.map(toEmployeeRow),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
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
    if (!isWithinEmployeeScope(e, viewer)) return null;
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

  /**
   * Resolves a manager id to a real, in-workspace employee.
   * An absent id means "no manager" (null). An id that doesn't resolve is an
   * error, not a silent no-op — quietly dropping it left the caller believing
   * they had assigned a manager when they hadn't.
   */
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
    if (!manager) throw new Error('Manager not found');
    return manager.id;
  }

  private async nextEmployeeNumber(workspaceId: string, db: PrismaClient): Promise<string> {
    const count = await db.employee.count({ where: { workspaceId } });
    return `EMP-${String(count + 1).padStart(3, '0')}`;
  }

  private hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  /**
   * Keeps the employee's open EmployeeCompensation row in step with the annual
   * salary on the Employee record.
   *
   * Payroll reads EmployeeCompensation, never Employee.salary — so without this,
   * a salary edit made through the employee form would be visible in the HR UI
   * while payroll quietly kept paying the old figure.
   *
   * The existing row's payFrequency is preserved (an employee paid biweekly
   * stays biweekly); only a brand-new row defaults to MONTHLY.
   */
  private async syncOpenCompensation(
    tx: Prisma.TransactionClient,
    employeeId: string,
    workspaceId: string,
    annualSalaryCents: number,
    currencyId: string | null,
    effectiveFrom: Date,
    reason: string,
  ): Promise<void> {
    const open = await tx.employeeCompensation.findFirst({
      where: { employeeId, workspaceId, effectiveTo: null },
      select: { id: true, payFrequency: true },
      orderBy: { effectiveFrom: 'desc' },
    });

    const frequency = open?.payFrequency ?? DEFAULT_PAY_FREQUENCY;
    const periods = PAY_PERIODS_PER_YEAR[frequency] ?? 12;
    const baseSalary = Math.round(annualSalaryCents / periods);

    if (open) {
      await tx.employeeCompensation.update({
        where: { id: open.id },
        data: { baseSalary, currencyId },
      });
      return;
    }

    await tx.employeeCompensation.create({
      data: {
        workspaceId,
        employeeId,
        baseSalary,
        payFrequency: DEFAULT_PAY_FREQUENCY,
        currencyId,
        effectiveFrom,
        reason,
      },
    });
  }

  /**
   * Finds (by email) or creates the User account backing an employee's login,
   * and ensures a WorkspaceMembership exists for this workspace. An existing
   * account (e.g. someone already employed in another workspace of this tenant)
   * is reused rather than duplicated — email is unique per tenant DB.
   */
  private async resolveOrCreateUser(
    email: string,
    firstName: string,
    lastName: string,
    workspaceId: string,
    password: string | undefined,
    db: PrismaClient,
  ): Promise<{ userId: string; membershipId: string }> {
    const trimmedEmail = email.trim();
    let user = await db.user.findFirst({
      where: { email: { equals: trimmedEmail, mode: 'insensitive' } },
      select: { id: true, passwordHash: true },
    });
    if (!user) {
      user = await db.user.create({
        data: {
          email: trimmedEmail,
          name: `${firstName} ${lastName}`.trim(),
          passwordHash: password ? await this.hashPassword(password) : null,
          status: password ? 'ACTIVE' : 'INVITED',
        },
        select: { id: true, passwordHash: true },
      });
    } else if (password && !user.passwordHash) {
      await db.user.update({
        where: { id: user.id },
        data: { passwordHash: await this.hashPassword(password), status: 'ACTIVE' },
      });
    }

    const membership = await db.workspaceMembership.upsert({
      where: { userId_workspaceId: { userId: user.id, workspaceId } },
      update: { status: 'ACTIVE' },
      create: { userId: user.id, workspaceId, status: 'ACTIVE' },
      select: { id: true },
    });

    return { userId: user.id, membershipId: membership.id };
  }

  /**
   * Ensures an existing employee has a login account, creating one on demand
   * (e.g. when a role is being assigned to an employee created before this
   * feature existed, or without one). No-op if the employee already has one.
   */
  async ensureLoginAccount(
    employeeId: string,
    workspaceId: string,
    password: string | undefined,
    db: PrismaClient,
  ): Promise<{ userId: string; membershipId: string }> {
    const employee = await db.employee.findFirst({
      where: { id: employeeId, workspaceId },
      select: { userId: true, membershipId: true, email: true, firstName: true, lastName: true },
    });
    if (!employee) throw new Error('Employee not found');
    if (employee.userId && employee.membershipId) {
      if (password) {
        await db.user.update({
          where: { id: employee.userId },
          data: { passwordHash: await this.hashPassword(password), status: 'ACTIVE' },
        });
      }
      return { userId: employee.userId, membershipId: employee.membershipId };
    }

    const ids = await this.resolveOrCreateUser(employee.email, employee.firstName, employee.lastName, workspaceId, password, db);
    await db.employee.update({ where: { id: employeeId }, data: { userId: ids.userId, membershipId: ids.membershipId } });
    return ids;
  }

  async create(input: CreateEmployeeInput, workspaceId: string, db: PrismaClient): Promise<EmployeeRow> {
    if (!input.firstName?.trim() || !input.lastName?.trim()) throw new Error('First and last name are required');
    if (!input.email?.trim()) throw new Error('Email is required');
    if (!EMAIL_RE.test(input.email.trim())) throw new Error('Email is not a valid address');
    if (!input.jobTitle?.trim()) throw new Error('Job title is required');
    if (!input.phone?.trim()) throw new Error('Phone is required');
    if (!input.location?.trim()) throw new Error('Location is required');
    if (!input.departmentId && !input.department) throw new Error('Department is required');

    // Parse and validate all date-only fields before any lookup, login creation,
    // employee-number allocation, or write can have a side effect.
    const startDate = input.startDate ? parseDate(input.startDate, 'Start date') : new Date();
    const dateOfBirth = input.dateOfBirth ? parseDate(input.dateOfBirth, 'Date of birth') : undefined;
    const probationEndDate = input.probationEndDate ? parseDate(input.probationEndDate, 'Probation end date') : undefined;
    const contractEndDate = input.contractEndDate ? parseDate(input.contractEndDate, 'Contract end date') : undefined;
    validateEmployeeDates({ dateOfBirth, startDate, probationEndDate, contractEndDate });

    // Salary is optional: an employee without one (e.g. an owner/CEO paid
    // outside the system) gets no EmployeeCompensation row, so payroll runs
    // skip them entirely.
    let salaryCents: number | null = null;
    if (input.salary !== undefined && input.salary !== null) {
      const annualSalary = Number(input.salary);
      if (Number.isNaN(annualSalary)) throw new Error('Salary must be a number');
      if (annualSalary < 0) throw new Error('Salary cannot be negative');
      salaryCents = Math.round(annualSalary * 100);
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

    // Every new employee gets a login by default, so they can be assigned a
    // role and sign in — password is optional (INVITED account otherwise).
    const login = input.createLogin === false
      ? null
      : await this.resolveOrCreateUser(input.email, input.firstName, input.lastName, workspaceId, input.password, db);

    const employeeNumber = await this.nextEmployeeNumber(workspaceId, db);

    // The employee record and its opening compensation row are written
    // together: payroll reads EmployeeCompensation, so a new hire that got one
    // without the other would be invisible to (or double-counted by) payroll.
    const employee = await db.$transaction(async (tx) => {
      const created = await tx.employee.create({
        data: {
          workspaceId,
          userId: login?.userId ?? input.userId,
          membershipId: login?.membershipId ?? input.membershipId,
          employeeNumber,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          email: input.email.trim(),
          phone: input.phone.trim(),
          departmentId,
          positionId,
          jobTitle: input.jobTitle.trim(),
          employmentType: normalizeEmploymentType(input.employmentType),
          jobType: normalizeJobType(input.jobType),
          status: normalizeStatus(input.status),
          workingHours: input.workingHours ?? 40,
          location: input.location.trim(),
          city: input.city,
          country: input.country,
          address: input.address,
          bio: input.bio,
          managerId,
          startDate,
          endDate: input.endDate ? parseDate(input.endDate, 'End date') : undefined,
          probationEndDate,
          contractEndDate,
          dateOfBirth,
          salary: salaryCents,
          currencyId,
          bankAccountNumber: input.bankAccountNumber,
          bankName: input.bankName,
          bankBranchCode: input.bankBranchCode,
          avatarUrl: input.avatarUrl,
          linkedinUrl: input.linkedinUrl,
          githubUrl: input.githubUrl,
          websiteUrl: input.websiteUrl,
          biometricId: input.biometricId,
          emergencyContactName: input.emergencyContactName,
          emergencyContactPhone: input.emergencyContactPhone,
          emergencyContactRelation: input.emergencyContactRelation,
        },
        include: EMPLOYEE_INCLUDE,
      });

      if (salaryCents !== null) {
        await this.syncOpenCompensation(
          tx, created.id, workspaceId, salaryCents, currencyId, startDate, 'Initial compensation on hire',
        );
      }

      // Re-read so the returned row carries the compensation we just wrote
      // (EMPLOYEE_INCLUDE resolves salary from it, not from the legacy column).
      return tx.employee.findUniqueOrThrow({ where: { id: created.id }, include: EMPLOYEE_INCLUDE });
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
      select: {
        id: true,
        deletedAt: true,
        email: true,
        userId: true,
        updatedAt: true,
        startDate: true,
        dateOfBirth: true,
        probationEndDate: true,
        contractEndDate: true,
      },
    });
    if (!existing) throw new Error('Employee not found');

    // Optimistic concurrency: a client that read the record and sends back the
    // updatedAt it saw gets a conflict instead of silently clobbering an edit
    // someone else made in between. Clients that omit it keep the old
    // last-write-wins behaviour.
    if (typeof patch.expectedUpdatedAt === 'string') {
      const seen = new Date(patch.expectedUpdatedAt).getTime();
      if (!Number.isNaN(seen) && seen < existing.updatedAt.getTime()) {
        throw new Error('This employee was changed by someone else — reload and try again');
      }
    }

    if ('phone' in patch && !String(patch.phone ?? '').trim()) throw new Error('Phone is required');
    if ('location' in patch && !String(patch.location ?? '').trim()) throw new Error('Location is required');

    // Email changes: validate, then reject collisions with a readable message
    // rather than letting Prisma's unique-constraint error surface raw.
    const newEmail = typeof patch.email === 'string' ? patch.email.trim() : null;
    const emailChanged = !!newEmail && newEmail.toLowerCase() !== existing.email.toLowerCase();
    if (newEmail !== null) {
      if (!newEmail) throw new Error('Email is required');
      if (!EMAIL_RE.test(newEmail)) throw new Error('Email is not a valid address');
      if (emailChanged) {
        const clash = await db.employee.findFirst({
          where: { workspaceId, email: { equals: newEmail, mode: 'insensitive' }, deletedAt: null, id: { not: id } },
          select: { id: true },
        });
        if (clash) throw new Error('An employee with this email already exists');

        // User.email is unique tenant-wide, so a login owned by someone in
        // another workspace also blocks the change — fail before writing the
        // employee row rather than leaving login and profile out of sync.
        if (existing.userId) {
          const loginClash = await db.user.findFirst({
            where: { email: { equals: newEmail, mode: 'insensitive' }, id: { not: existing.userId } },
            select: { id: true },
          });
          if (loginClash) throw new Error('Another login account already uses this email');
        }
      }
    }

    const data: Prisma.EmployeeUpdateInput = {};
    for (const field of UPDATABLE_FIELDS) {
      if (field in patch) (data as Record<string, unknown>)[field] = patch[field];
    }
    if (newEmail) data.email = newEmail;
    // Frontend column alias: role → jobTitle
    if (typeof patch.role === 'string' && patch.role.trim()) data.jobTitle = patch.role.trim();
    if (patch.status !== undefined) data.status = normalizeStatus(patch.status);
    if (patch.employmentType !== undefined) data.employmentType = normalizeEmploymentType(patch.employmentType);
    if (patch.jobType !== undefined) data.jobType = normalizeJobType(patch.jobType);

    // Parse incoming date changes; merge with current stored dates for validation.
    const hasStartPatch = (typeof patch.startDate === 'string' && patch.startDate.length > 0)
      || (typeof patch.hireDate === 'string' && patch.hireDate.length > 0);
    const updatedStartDate = typeof patch.startDate === 'string' && patch.startDate
      ? parseDate(patch.startDate, 'Start date')
      : typeof patch.hireDate === 'string' && patch.hireDate
        ? parseDate(patch.hireDate, 'Hire date')
        : null;
    const hasDobPatch = typeof patch.dateOfBirth === 'string' || typeof patch.birthday === 'string';
    const updatedDob = typeof patch.dateOfBirth === 'string'
      ? patch.dateOfBirth ? parseDate(patch.dateOfBirth, 'Date of birth') : null
      : typeof patch.birthday === 'string'
        ? patch.birthday ? parseDate(patch.birthday, 'Birthday') : null
        : null;
    const hasProbEndPatch = patch.probationEndDate !== undefined;
    const updatedProbEnd = hasProbEndPatch
      ? patch.probationEndDate ? parseDate(patch.probationEndDate as string, 'Probation end date') : null
      : null;
    const hasContEndPatch = patch.contractEndDate !== undefined;
    const updatedContEnd = hasContEndPatch
      ? patch.contractEndDate ? parseDate(patch.contractEndDate as string, 'Contract end date') : null
      : null;

    // Merge: incoming field (including an explicit null) if present, otherwise
    // the stored value. This catches invalid relationships in partial updates.
    const mergedDates = {
      startDate: hasStartPatch ? updatedStartDate : existing.startDate,
      dateOfBirth: hasDobPatch ? updatedDob : existing.dateOfBirth,
      probationEndDate: hasProbEndPatch ? updatedProbEnd : existing.probationEndDate,
      contractEndDate: hasContEndPatch ? updatedContEnd : existing.contractEndDate,
    };

    // Validate the merged state before writing.
    validateEmployeeDates(mergedDates);

    if (hasStartPatch && updatedStartDate) data.startDate = updatedStartDate;
    if (patch.endDate !== undefined) data.endDate = patch.endDate ? parseDate(patch.endDate as string, 'End date') : null;
    if (hasProbEndPatch) data.probationEndDate = updatedProbEnd;
    if (hasContEndPatch) data.contractEndDate = updatedContEnd;
    if (hasDobPatch) data.dateOfBirth = updatedDob;

    let newSalaryCents: number | null = null;
    let clearSalary = false;
    if (patch.salary !== undefined) {
      if (patch.salary === null || patch.salary === '') {
        // Explicitly clearing the salary takes the employee out of payroll —
        // their open compensation row is closed in the transaction below.
        clearSalary = true;
        data.salary = null;
      } else {
        const salary = Number(patch.salary);
        if (Number.isNaN(salary)) throw new Error('Salary must be a number');
        if (salary < 0) throw new Error('Salary cannot be negative');
        newSalaryCents = Math.round(salary * 100);
        data.salary = newSalaryCents;
      }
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
    // A position carries a permission baseline that stacks onto the user's role
    // grants, so changing it changes what they can do — invalidate their cache
    // after the write.
    const positionChanged = patch.positionId !== undefined;
    if (patch.positionId !== undefined) {
      const positionId = await this.resolvePosition(patch.positionId as string | undefined, db);
      data.position = positionId ? { connect: { id: positionId } } : { disconnect: true };
    }
    let newCurrencyId: string | null | undefined;
    if (patch.currencyId !== undefined || patch.currency !== undefined) {
      newCurrencyId = await this.resolveCurrency(
        { currencyId: patch.currencyId as string | undefined, currency: patch.currency as string | undefined },
        db,
      );
      data.currency = newCurrencyId ? { connect: { id: newCurrencyId } } : { disconnect: true };
    }
    if (patch.managerId !== undefined) {
      if (patch.managerId === id) throw new Error('An employee cannot be their own manager');
      const managerId = await this.resolveManager(workspaceId, patch.managerId as string | undefined, db);
      data.manager = managerId ? { connect: { id: managerId } } : { disconnect: true };
    }

    const employee = await db.$transaction(async (tx) => {
      const updated = await tx.employee.update({ where: { id }, data, include: EMPLOYEE_INCLUDE });

      // The linked User row is the actual login identity — leaving it behind
      // means the employee keeps signing in (and receiving password resets and
      // notifications) at their old address while HR sees the new one.
      if (emailChanged && existing.userId) {
        await tx.user.update({ where: { id: existing.userId }, data: { email: newEmail! } });
      }

      // A salary (or currency) edit must reach payroll, which reads
      // EmployeeCompensation and never Employee.salary.
      if (clearSalary) {
        // Close the open compensation row — payroll's generate() only picks up
        // employees with an open (effectiveTo: null) row, so this employee is
        // skipped by future runs.
        await tx.employeeCompensation.updateMany({
          where: { employeeId: id, workspaceId, effectiveTo: null },
          data: { effectiveTo: new Date() },
        });
      } else if (newSalaryCents !== null || newCurrencyId !== undefined) {
        const salaryCents = newSalaryCents ?? updated.salary;
        const currencyId = newCurrencyId !== undefined ? newCurrencyId : updated.currencyId;
        // A currency-only edit on an employee with no salary on file has no
        // compensation row to keep in step — nothing to sync.
        if (salaryCents !== null) {
          await this.syncOpenCompensation(
            tx, id, workspaceId, salaryCents, currencyId, updated.startDate, 'Salary updated',
          );
        }
      }

      if (clearSalary || newSalaryCents !== null || newCurrencyId !== undefined) {
        // Re-read so the returned row reflects the compensation we just synced.
        return tx.employee.findUniqueOrThrow({ where: { id }, include: EMPLOYEE_INCLUDE });
      }
      return updated;
    });

    if (positionChanged && existing.userId) {
      await invalidateEffectivePermissions(db, { userId: existing.userId, workspaceId });
    }

    return toEmployeeRow(employee);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.employee.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Employee not found');
    await db.employee.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  /**
   * Copies an employee as a draft for a similar hire. The copy gets a
   * plus-addressed placeholder email (deliverable, and unique per workspace)
   * and no login account — the caller is expected to send the user straight to
   * the edit form to set a real email. Sensitive fields (bank details,
   * emergency contact, home address, biometric id) are deliberately not copied.
   */
  async duplicate(id: string, workspaceId: string, db: PrismaClient): Promise<EmployeeRow> {
    const src = await db.employee.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!src) throw new Error('Employee not found');

    const [local, domain] = src.email.split('@');
    const suffix = String(Date.now()).slice(-6);
    const copyEmail = domain ? `${local}+copy${suffix}@${domain}` : `copy${suffix}.${src.email}`;
    const employeeNumber = await this.nextEmployeeNumber(workspaceId, db);
    const startDate = new Date();

    const copy = await db.$transaction(async (tx) => {
      const created = await tx.employee.create({
        data: {
          workspaceId,
          employeeNumber,
          firstName: src.firstName,
          lastName: `${src.lastName} (copy)`,
          email: copyEmail,
          phone: src.phone,
          departmentId: src.departmentId,
          positionId: src.positionId,
          jobTitle: src.jobTitle,
          employmentType: src.employmentType,
          jobType: src.jobType,
          status: 'ACTIVE',
          workingHours: src.workingHours,
          location: src.location,
          city: src.city,
          country: src.country,
          managerId: src.managerId,
          startDate,
          salary: src.salary,
          currencyId: src.currencyId,
        },
        include: EMPLOYEE_INCLUDE,
      });

      // Same contract as create(): payroll reads EmployeeCompensation, so a copy
      // without one would be a salaried employee payroll cannot see. A source
      // with no salary on file stays out of payroll, like the original.
      if (src.salary !== null) {
        await this.syncOpenCompensation(
          tx, created.id, workspaceId, src.salary, src.currencyId, startDate, 'Duplicated from existing employee',
        );
      }

      return tx.employee.findUniqueOrThrow({ where: { id: created.id }, include: EMPLOYEE_INCLUDE });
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
    options: { updateExisting?: boolean; maxUsers?: number },
    workspaceId: string,
    db: PrismaClient,
  ): Promise<BulkImportReport> {
    const { maxUsers } = options;
    const inLimit = (work: (client: PrismaClient) => Promise<unknown>): Promise<unknown> =>
      maxUsers === undefined ? work(db) : withSeatLimit(db, maxUsers, work);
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
          await inLimit((tx) => this.update(existing.id, row as unknown as Record<string, unknown>, workspaceId, tx));
          report.updated++;
        } else {
          await inLimit((tx) => this.create(row, workspaceId, tx));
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
