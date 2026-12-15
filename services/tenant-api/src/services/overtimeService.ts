import type { Prisma, PrismaClient, ApprovalStatus } from '@prisma/tenant-client';
import { calendarDay, getWorkspaceTimezone } from '../utils/workspaceTime';
import { resolveWorkingDays } from './leaveRules';
import { PAY_CURRENCY_SELECT, payCurrencySymbol } from '../utils/payCurrency';
import { shortDay } from '../utils/shortDay';
import { NotificationService } from './notificationService';
import type { PermissionScope } from '../utils/permissionScope';

/* ────────────────────────────────────────────────────────────────────
   Overtime service — enterprise (workspace-scoped) schema.
──────────────────────────────────────────────────────────────────── */

const notificationService = new NotificationService();

const OVERTIME_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true, departmentId: true, managerId: true, department: { select: { name: true } }, ...PAY_CURRENCY_SELECT } },
} satisfies Prisma.OvertimeInclude;

type OvertimeWithRelations = Prisma.OvertimeGetPayload<{ include: typeof OVERTIME_INCLUDE }>;

const STATUS_TO_ROW: Record<ApprovalStatus, string> = { PENDING: 'pending', APPROVED: 'approved', REJECTED: 'rejected' };
const ROW_TO_STATUS: Record<string, ApprovalStatus> = { pending: 'PENDING', approved: 'APPROVED', rejected: 'REJECTED' };

function normalizeStatus(input: unknown): ApprovalStatus | undefined {
  if (typeof input !== 'string') return undefined;
  const upper = input.trim().toUpperCase();
  if (['PENDING', 'APPROVED', 'REJECTED'].includes(upper)) return upper as ApprovalStatus;
  return ROW_TO_STATUS[input.trim().toLowerCase()];
}

export interface OvertimeRow {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  date: string;
  hours: number;
  rate: string;
  rateMultiplier: number;
  /** Major currency units, in the employee's pay currency. */
  amount: number;
  /** Null = the workspace's base currency. */
  currencySymbol: string | null;
  reason: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(o: OvertimeWithRelations): OvertimeRow {
  return {
    id: o.id,
    employeeId: o.employeeId,
    employeeName: `${o.employee.firstName} ${o.employee.lastName}`.trim(),
    department: o.employee.department?.name ?? 'Unassigned',
    date: o.date.toISOString(),
    hours: Number(o.hours),
    rate: `${Number(o.rateMultiplier)}x`,
    rateMultiplier: Number(o.rateMultiplier),
    amount: Math.round(o.amount / 100),
    currencySymbol: payCurrencySymbol(o.employee),
    reason: o.reason,
    status: STATUS_TO_ROW[o.status],
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    deletedAt: o.deletedAt?.toISOString() ?? null,
  };
}

function startOfUtcDay(input: Date | string): Date {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) throw new Error('Date must be a valid date');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

const DEFAULT_RATE_MULTIPLIER = 1.5;
const MAX_RATE_MULTIPLIER = 3;
const HOURS_PER_DAY = 24;

/** Accepts 1.5 or "1.5x". The range matters because the requester picks the rate and it prices the claim. */
function parseRateMultiplier(input: unknown): number {
  if (input === undefined || input === null || input === '') return DEFAULT_RATE_MULTIPLIER;
  const n = Number(String(input).replace(/x$/i, ''));
  if (!(n >= 1 && n <= MAX_RATE_MULTIPLIER)) throw new Error(`Rate must be between 1x and ${MAX_RATE_MULTIPLIER}x`);
  return n;
}

export interface OvertimeListFilters {
  employeeId?: string;
  status?: string;
}

export interface OvertimeViewer {
  employeeId: string | null;
  departmentId: string | null;
  scope: PermissionScope;
}

/**
 * Row-visibility predicate for the viewer's scope. Returned as a standalone
 * constraint so callers can place it in `where.AND` — a caller-supplied filter
 * (e.g. `?employeeId=`) then *intersects* with it instead of overwriting it.
 */
function scopeWhere(viewer: OvertimeViewer): Prisma.OvertimeWhereInput {
  if (viewer.scope === 'own') return { employeeId: viewer.employeeId ?? '__none__' };
  if (viewer.scope === 'team') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { managerId: viewer.employeeId ?? '__none__' }] } };
  }
  if (viewer.scope === 'department') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { departmentId: viewer.departmentId ?? '__none__' }] } };
  }
  return {};
}

export interface CreateOvertimeInput {
  employeeId?: string;
  date: string;
  hours: number;
  rate?: string | number;
  reason?: string;
  /** hourly base rate in major currency units — used to compute `amount`. Defaults to a flat per-hour credit if omitted. */
  hourlyRate?: number;
}

const DEFAULT_HOURLY_RATE = 25; // used only when the employee has no compensation on file
const STANDARD_HOURS_PER_YEAR = 2080; // 52 weeks × 40 h
const PERIODS_PER_YEAR: Record<string, number> = { MONTHLY: 12, SEMI_MONTHLY: 24, BIWEEKLY: 26, WEEKLY: 52 };

export interface OvertimePolicyRow {
  id: string;
  name: string;
  description: string | null;
  dailyThresholdHours: number | null;
  weeklyThresholdHours: number | null;
  baseMultiplier: number;
  weekendMultiplier: number | null;
  holidayMultiplier: number | null;
  requiresApproval: boolean;
  autoApproveMaxHours: number | null;
  allowCompTime: boolean;
  compTimeRate: number | null;
  compTimeExpiryDays: number | null;
}

export class OvertimeService {
  /** Positive hours, and no more than a day's worth once the person's other live claims for that date are counted. */
  private async assertHours(
    hours: number,
    { employeeId, date, excludeId }: { employeeId: string; date: Date; excludeId?: string },
    workspaceId: string,
    db: PrismaClient,
  ): Promise<void> {
    if (!(hours > 0)) throw new Error('Hours must be greater than zero');
    const { _sum } = await db.overtime.aggregate({
      where: { workspaceId, employeeId, date, deletedAt: null, status: { not: 'REJECTED' }, ...(excludeId ? { id: { not: excludeId } } : {}) },
      _sum: { hours: true },
    });
    const logged = Number(_sum.hours ?? 0);
    if (logged + hours > HOURS_PER_DAY) {
      throw new Error(logged > 0 ? `Overtime for this day would exceed 24 hours (${logged}h already logged)` : 'Overtime cannot exceed 24 hours in a day');
    }
  }

  /**
   * Hourly rate in major units from the employee's current compensation
   * (annualised base ÷ 2,080 standard hours). Overtime used to be priced at a
   * flat 25/hour for everyone, whatever they earn.
   */
  private async hourlyRateFor(employeeId: string, workspaceId: string, db: PrismaClient): Promise<number> {
    const comp = await db.employeeCompensation.findFirst({
      where: { employeeId, workspaceId, effectiveTo: null },
      select: { baseSalary: true, payFrequency: true },
      orderBy: { effectiveFrom: 'desc' },
    });
    if (!comp) return DEFAULT_HOURLY_RATE;
    const annual = (comp.baseSalary / 100) * (PERIODS_PER_YEAR[comp.payFrequency] ?? 12);
    return Math.round((annual / STANDARD_HOURS_PER_YEAR) * 100) / 100;
  }

  /**
   * The multiplier a date earns under the workspace's overtime policy: the
   * holiday rate on a holiday, the weekend rate on a non-working day, the base
   * rate otherwise. Falls back to 1.5× / 2× / 2.5× when no policy sets one.
   */
  async rateForDate(date: Date, workspaceId: string, db: PrismaClient): Promise<number> {
    const [policy, holiday, workingDays] = await Promise.all([
      this.getPolicy(workspaceId, db),
      db.holiday.findFirst({ where: { workspaceId, deletedAt: null, date }, select: { id: true } }),
      resolveWorkingDays(workspaceId, db),
    ]);
    const base = policy?.baseMultiplier || DEFAULT_RATE_MULTIPLIER;
    if (holiday) return policy?.holidayMultiplier ?? 2.5;
    const weekday = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][date.getUTCDay()]!;
    if (!workingDays.has(weekday)) return policy?.weekendMultiplier ?? 2;
    return base;
  }

  async getPolicy(workspaceId: string, db: PrismaClient): Promise<OvertimePolicyRow | null> {
    const policy =
      (await db.overtimePolicy.findFirst({ where: { workspaceId, isActive: true, deletedAt: null } })) ??
      (await db.overtimePolicy.findFirst({ where: { workspaceId: null, isActive: true, deletedAt: null } }));
    if (!policy) return null;
    return {
      id: policy.id,
      name: policy.name,
      description: policy.description,
      dailyThresholdHours: policy.dailyThresholdHours ? Number(policy.dailyThresholdHours) : null,
      weeklyThresholdHours: policy.weeklyThresholdHours ? Number(policy.weeklyThresholdHours) : null,
      baseMultiplier: Number(policy.baseMultiplier),
      weekendMultiplier: policy.weekendMultiplier ? Number(policy.weekendMultiplier) : null,
      holidayMultiplier: policy.holidayMultiplier ? Number(policy.holidayMultiplier) : null,
      requiresApproval: policy.requiresApproval,
      autoApproveMaxHours: policy.autoApproveMaxHours ? Number(policy.autoApproveMaxHours) : null,
      allowCompTime: policy.allowCompTime,
      compTimeRate: policy.compTimeRate ? Number(policy.compTimeRate) : null,
      compTimeExpiryDays: policy.compTimeExpiryDays,
    };
  }

  async list(filters: OvertimeListFilters, viewer: OvertimeViewer, workspaceId: string, db: PrismaClient): Promise<OvertimeRow[]> {
    const where: Prisma.OvertimeWhereInput = {
      workspaceId,
      deletedAt: null,
      AND: [scopeWhere(viewer)],
    };

    if (filters.employeeId) where.employeeId = filters.employeeId;
    const status = normalizeStatus(filters.status);
    if (status) where.status = status;

    const rows = await db.overtime.findMany({ where, include: OVERTIME_INCLUDE, orderBy: { date: 'desc' }, take: 500 });
    return rows.map(toRow);
  }

  async getById(id: string, viewer: OvertimeViewer, workspaceId: string, db: PrismaClient): Promise<OvertimeRow | null> {
    // Scope enforced in the query, so team/department viewers are bounded too.
    const o = await db.overtime.findFirst({
      where: { id, workspaceId, deletedAt: null, AND: [scopeWhere(viewer)] },
      include: OVERTIME_INCLUDE,
    });
    if (!o) return null;
    return toRow(o);
  }

  async create(input: CreateOvertimeInput, actingEmployeeId: string, workspaceId: string, db: PrismaClient): Promise<OvertimeRow> {
    const employeeId = input.employeeId || actingEmployeeId;
    if (!employeeId) throw new Error('Employee is required');
    if (!input.date) throw new Error('Date is required');
    const date = startOfUtcDay(input.date);
    if (date > calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db))) {
      throw new Error('Overtime is logged after it is worked, so the date cannot be in the future');
    }
    await this.assertHours(input.hours, { employeeId, date }, workspaceId, db);

    // The rate comes from the date and the policy. Only someone pricing another
    // person's overtime (the controller decides) may set it by hand.
    const rateMultiplier = input.rate !== undefined && input.rate !== null && input.rate !== ''
      ? parseRateMultiplier(input.rate)
      : await this.rateForDate(date, workspaceId, db);
    const hourlyRate = input.hourlyRate ?? (await this.hourlyRateFor(employeeId, workspaceId, db));
    const amountCents = Math.round(input.hours * hourlyRate * rateMultiplier * 100);

    const overtime = await db.overtime.create({
      data: {
        workspaceId,
        employeeId,
        date,
        hours: input.hours,
        rateMultiplier,
        amount: amountCents,
        reason: input.reason,
        status: 'PENDING',
      },
      include: OVERTIME_INCLUDE,
    });
    void notificationService.requestWaiting({
      employeeId,
      filedById: actingEmployeeId,
      module: 'overtime',
      title: 'Overtime pending your approval',
      summary: `${Number(overtime.hours)}h on ${shortDay(date)}.`,
      category: 'attendance',
      actionUrl: '/overtime-approval',
    }, db);
    return toRow(overtime);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<OvertimeRow> {
    const existing = await db.overtime.findFirst({
      where: { id, workspaceId },
      select: { id: true, employeeId: true, date: true, hours: true, rateMultiplier: true, amount: true, status: true },
    });
    if (!existing) throw new Error('Overtime request not found');

    const data: Prisma.OvertimeUpdateInput = {};
    const status = normalizeStatus(patch.status);
    if (status) data.status = status;
    if (typeof patch.reason === 'string') data.reason = patch.reason;
    if (patch.hours !== undefined || patch.rate !== undefined) {
      const hours = patch.hours !== undefined ? Number(patch.hours) : Number(existing.hours);
      const rate = patch.rate !== undefined ? parseRateMultiplier(patch.rate) : Number(existing.rateMultiplier);
      await this.assertHours(hours, { employeeId: existing.employeeId, date: existing.date, excludeId: id }, workspaceId, db);
      data.hours = hours;
      data.rateMultiplier = rate;
      // Re-price at the hourly rate the entry was logged with, so a later raise doesn't change past overtime.
      data.amount = Math.round((existing.amount / (Number(existing.hours) * Number(existing.rateMultiplier))) * hours * rate);
    }
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const overtime = await db.overtime.update({ where: { id }, data, include: OVERTIME_INCLUDE });
    if (status && status !== 'PENDING' && status !== existing.status) {
      const outcome = status.toLowerCase();
      void notificationService.requestDecided({
        employeeId: existing.employeeId,
        title: `Overtime ${outcome}`,
        message: `Your ${Number(overtime.hours)}h of overtime on ${shortDay(overtime.date)} was ${outcome}.`,
        good: status === 'APPROVED',
        category: 'attendance',
        actionUrl: '/overtime-approval',
      }, db);
    }
    return toRow(overtime);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.overtime.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Overtime request not found');
    await db.overtime.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.overtime.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.overtime.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }
}

export const overtimeService = new OvertimeService();
