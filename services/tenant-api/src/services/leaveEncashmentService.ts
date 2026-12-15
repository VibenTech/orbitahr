import type { Prisma, PrismaClient, ApprovalStatus } from '@prisma/tenant-client';
import { PAY_CURRENCY_SELECT, payCurrencySymbol } from '../utils/payCurrency';
import type { PermissionScope } from '../utils/permissionScope';
import { NotificationService } from './notificationService';
import { resolveLeavePolicy, resolveWorkingDays } from './leaveRules';
import { ensureBalance } from './leaveService';

const notificationService = new NotificationService();

/* ────────────────────────────────────────────────────────────────────
   Leave encashment service — enterprise (workspace-scoped) schema.
   Balance is validated against the LeaveBalance snapshot at request
   time; approval posts a LeaveLedgerEntry (entryType: ENCASHMENT,
   negative days) and decrements the snapshot in one transaction —
   mirrors the accrual/consumption pattern already used by
   leaveService.ts's transitionStatus for LeaveRequest approvals.
──────────────────────────────────────────────────────────────────── */

const ENCASHMENT_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true, userId: true, departmentId: true, managerId: true, ...PAY_CURRENCY_SELECT } },
  leaveType: { select: { id: true, name: true, code: true, color: true } },
} satisfies Prisma.LeaveEncashmentInclude;

type EncashmentWithRelations = Prisma.LeaveEncashmentGetPayload<{ include: typeof ENCASHMENT_INCLUDE }>;

const VALID_TRANSITIONS: Record<ApprovalStatus, ApprovalStatus[]> = {
  PENDING: ['APPROVED', 'REJECTED'],
  APPROVED: ['REJECTED', 'PENDING'],
  REJECTED: ['APPROVED', 'PENDING'],
};

export interface LeaveEncashmentRow {
  id: string;
  employeeId: string;
  employeeName: string;
  departmentId: string | null;
  leaveTypeId: string;
  leaveType: string;
  leaveTypeColor: string;
  days: number;
  /** Major currency units (e.g. dollars). */
  ratePerDay: number;
  /** Major currency units (e.g. dollars). */
  amount: number;
  /** The employee's pay currency; null = the workspace's base currency. */
  currencySymbol: string | null;
  notes: string | null;
  rejectionReason: string | null;
  /** Lowercase display status ("pending" | "approved" | "rejected"). */
  status: string;
  requestedDate: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(e: EncashmentWithRelations): LeaveEncashmentRow {
  return {
    id: e.id,
    employeeId: e.employeeId,
    employeeName: `${e.employee.firstName} ${e.employee.lastName}`.trim(),
    departmentId: e.employee.departmentId,
    leaveTypeId: e.leaveTypeId,
    leaveType: e.leaveType.name,
    leaveTypeColor: e.leaveType.color,
    days: Number(e.days),
    ratePerDay: e.ratePerDay / 100,
    amount: e.amount / 100,
    currencySymbol: payCurrencySymbol(e.employee),
    notes: e.notes ?? null,
    rejectionReason: e.rejectionReason ?? null,
    status: e.status.toLowerCase(),
    requestedDate: e.requestedDate.toISOString(),
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
    deletedAt: e.deletedAt?.toISOString() ?? null,
  };
}

export interface EncashmentListFilters {
  employeeId?: string;
  status?: string;
}

export interface EncashmentViewer {
  employeeId: string | null;
  departmentId: string | null;
  scope: PermissionScope;
}

export interface CreateEncashmentInput {
  employeeId?: string;
  leaveTypeId: string;
  days: number;
  notes?: string;
  requestedDate?: string;
}

function normalizeStatus(input: unknown): ApprovalStatus | undefined {
  if (typeof input !== 'string') return undefined;
  const upper = input.trim().toUpperCase();
  return (['PENDING', 'APPROVED', 'REJECTED'] as const).includes(upper as ApprovalStatus)
    ? (upper as ApprovalStatus)
    : undefined;
}

function scopeWhere(viewer: EncashmentViewer): Prisma.LeaveEncashmentWhereInput {
  if (viewer.scope === 'own') return { employeeId: viewer.employeeId ?? '__none__' };
  if (viewer.scope === 'team') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { managerId: viewer.employeeId ?? '__none__' }] } };
  }
  if (viewer.scope === 'department') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { departmentId: viewer.departmentId ?? '__none__' }] } };
  }
  return {};
}

const PERIODS_PER_YEAR: Record<string, number> = { MONTHLY: 12, SEMI_MONTHLY: 24, BIWEEKLY: 26, WEEKLY: 52 };

/**
 * One working day's pay, in cents: annual base pay (the current compensation
 * record, else the salary on the employee) over the workspace's working days
 * in a year. Worked out here so nobody sets their own payout rate.
 */
export async function dailyPayCents(employeeId: string, workspaceId: string, db: PrismaClient): Promise<number> {
  const [compensation, employee, workingDays] = await Promise.all([
    db.employeeCompensation.findFirst({
      where: { employeeId, workspaceId, effectiveTo: null },
      orderBy: { effectiveFrom: 'desc' },
      select: { baseSalary: true, payFrequency: true },
    }),
    db.employee.findFirst({ where: { id: employeeId, workspaceId, deletedAt: null }, select: { salary: true } }),
    resolveWorkingDays(workspaceId, db),
  ]);
  if (!employee) throw new Error('Employee not found');
  const annual = compensation
    ? compensation.baseSalary * (PERIODS_PER_YEAR[compensation.payFrequency] ?? 12)
    : employee.salary ?? 0;
  if (annual <= 0) throw new Error('No salary is on file for this employee, so the payout cannot be worked out. Ask HR to add one.');
  return Math.round(annual / (workingDays.size * 52));
}

/** A correction to the request itself, as opposed to a decision on it or archiving it. */
export function isDetailEdit(patch: Record<string, unknown>): boolean {
  return patch.status === undefined && ['days', 'leaveTypeId', 'employeeId', 'notes'].some((key) => patch[key] !== undefined);
}

export class LeaveEncashmentService {
  async list(filters: EncashmentListFilters, viewer: EncashmentViewer, workspaceId: string, db: PrismaClient): Promise<LeaveEncashmentRow[]> {
    // Scope goes in AND, not spread onto `where` — spreading put it on the same
    // `employeeId` key that the caller-supplied filter below then overwrote.
    const where: Prisma.LeaveEncashmentWhereInput = {
      workspaceId,
      deletedAt: null,
      AND: [scopeWhere(viewer)],
    };
    if (filters.employeeId) where.employeeId = filters.employeeId;
    const status = normalizeStatus(filters.status);
    if (status) where.status = status;

    const rows = await db.leaveEncashment.findMany({
      where,
      include: ENCASHMENT_INCLUDE,
      orderBy: { requestedDate: 'desc' },
      take: 500,
    });
    return rows.map(toRow);
  }

  async getById(id: string, viewer: EncashmentViewer, workspaceId: string, db: PrismaClient): Promise<LeaveEncashmentRow | null> {
    // Scope enforced in the query, so team/department viewers are bounded too.
    const e = await db.leaveEncashment.findFirst({
      where: { id, workspaceId, deletedAt: null, AND: [scopeWhere(viewer)] },
      include: ENCASHMENT_INCLUDE,
    });
    if (!e) return null;
    return toRow(e);
  }

  /** Checks the days against the live balance and works out what they pay. `exceptId` leaves out the request being edited. */
  private async price(
    { employeeId, leaveTypeId, days, requestedDate, exceptId }: { employeeId: string; leaveTypeId: string; days: number; requestedDate: Date; exceptId?: string },
    workspaceId: string,
    db: PrismaClient,
  ): Promise<{ days: number; ratePerDay: number; amount: number }> {
    if (!Number.isFinite(days) || days <= 0) throw new Error('Days must be greater than zero');
    const roundedDays = Math.round(days * 100) / 100;
    const leaveType = await db.leaveType.findFirst({ where: { id: leaveTypeId, deletedAt: null } });
    if (!leaveType) throw new Error('Leave type not found');
    if (!leaveType.isEncashable) throw new Error(`${leaveType.name} is not eligible for encashment`);

    const year = requestedDate.getUTCFullYear();

    const policy = await resolveLeavePolicy(leaveTypeId, workspaceId, db);
    const balance = await ensureBalance(employeeId, leaveTypeId, year, workspaceId, policy, db);
    const remaining = Number(balance.remaining);

    // CRIT-03: Deduct pending unapproved encashment requests to prevent double spending
    const pendingAgg = await db.leaveEncashment.aggregate({
      _sum: { days: true },
      where: { workspaceId, employeeId, leaveTypeId, status: 'PENDING', deletedAt: null, ...(exceptId ? { id: { not: exceptId } } : {}) },
    });
    const pendingDays = pendingAgg._sum.days ? Number(pendingAgg._sum.days) : 0;
    const effectiveRemaining = remaining - pendingDays;

    if (effectiveRemaining < roundedDays) {
      throw new Error(
        `Insufficient balance: ${remaining} day(s) remaining` +
          (pendingDays > 0 ? `, of which ${pendingDays} are already pending approval.` : '.'),
      );
    }

    const ratePerDayCents = await dailyPayCents(employeeId, workspaceId, db);
    const amountCents = Math.round(ratePerDayCents * roundedDays);
    return { days: roundedDays, ratePerDay: ratePerDayCents, amount: amountCents };
  }

  async create(input: CreateEncashmentInput, actingEmployeeId: string, workspaceId: string, db: PrismaClient): Promise<LeaveEncashmentRow> {
    const employeeId = input.employeeId || actingEmployeeId;
    if (!employeeId) throw new Error('Employee is required');
    if (!input.leaveTypeId) throw new Error('Leave type is required');
    if (!input.days || input.days <= 0) throw new Error('Days must be greater than zero');

    const reqDate = input.requestedDate ? new Date(input.requestedDate) : new Date();
    const priced = await this.price({ employeeId, leaveTypeId: input.leaveTypeId, days: input.days, requestedDate: reqDate }, workspaceId, db);
    const encashment = await db.leaveEncashment.create({
      data: {
        workspaceId,
        employeeId,
        leaveTypeId: input.leaveTypeId,
        ...priced,
        notes: input.notes?.trim() || null,
        status: 'PENDING',
        requestedDate: reqDate,
      },
      include: ENCASHMENT_INCLUDE,
    });
    void notificationService.requestWaiting({
      employeeId,
      filedById: actingEmployeeId,
      module: 'leave-encashment',
      title: 'Leave encashment pending your approval',
      summary: `${priced.days} day(s) of ${encashment.leaveType.name}.`,
      category: 'leave',
      actionUrl: '/leave-encashment',
    }, db);
    return toRow(encashment);
  }

  /** Generic PATCH entry point — the frontend's status-change and
   *  archive/restore row actions send `{status}` or `{archivedAt}` /
   *  `{archivedAt: null, deletedAt: null}` directly rather than hitting
   *  dedicated routes. Delegates to transitionStatus for status changes. */
  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<LeaveEncashmentRow> {
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') {
      const existing = await db.leaveEncashment.findFirst({ where: { id, workspaceId }, select: { id: true } });
      if (!existing) throw new Error('Encashment request not found');
      const archived = await db.leaveEncashment.update({ where: { id }, data: { deletedAt: new Date() }, include: ENCASHMENT_INCLUDE });
      return toRow(archived);
    }
    if ('deletedAt' in patch && patch.deletedAt === null) {
      const existing = await db.leaveEncashment.findFirst({ where: { id, workspaceId }, select: { id: true } });
      if (!existing) throw new Error('Encashment request not found');
      const restored = await db.leaveEncashment.update({ where: { id }, data: { deletedAt: null }, include: ENCASHMENT_INCLUDE });
      return toRow(restored);
    }
    if (isDetailEdit(patch)) return this.editPending(id, patch, workspaceId, db);
    const status = normalizeStatus(patch.status);
    if (!status) throw new Error('A valid status (pending, approved, or rejected) is required');
    const rejectionReason = typeof patch.rejectionReason === 'string' ? patch.rejectionReason : undefined;
    return this.transitionStatus(id, status, workspaceId, db, rejectionReason);
  }

  /** Corrects a request still waiting for a decision; the payout is worked out again. */
  private async editPending(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<LeaveEncashmentRow> {
    const existing = await db.leaveEncashment.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) throw new Error('Encashment request not found');
    if (existing.status !== 'PENDING') throw new Error('Only a pending request can be changed');
    if (patch.employeeId && patch.employeeId !== existing.employeeId) throw new Error('The employee cannot be changed. Archive this request and file a new one.');
    const leaveTypeId = typeof patch.leaveTypeId === 'string' && patch.leaveTypeId ? patch.leaveTypeId : existing.leaveTypeId;
    const days = patch.days === undefined ? Number(existing.days) : Number(patch.days);
    const priced = await this.price({ employeeId: existing.employeeId, leaveTypeId, days, requestedDate: existing.requestedDate, exceptId: id }, workspaceId, db);
    // Conditional, so an approval landing at the same moment isn't repriced after the fact.
    const { count } = await db.leaveEncashment.updateMany({
      where: { id, workspaceId, status: 'PENDING' },
      data: { ...priced, leaveTypeId, ...(typeof patch.notes === 'string' ? { notes: patch.notes.trim() || null } : {}) },
    });
    if (count === 0) throw new Error('Only a pending request can be changed');
    return toRow(await db.leaveEncashment.findUniqueOrThrow({ where: { id }, include: ENCASHMENT_INCLUDE }));
  }

  async transitionStatus(
    id: string,
    next: ApprovalStatus,
    workspaceId: string,
    db: PrismaClient,
    rejectionReason?: string,
  ): Promise<LeaveEncashmentRow> {
    const existing = await db.leaveEncashment.findFirst({
      where: { id, workspaceId },
      select: { id: true, status: true, employeeId: true, leaveTypeId: true, days: true, requestedDate: true },
    });
    if (!existing) throw new Error('Encashment request not found');
    if (existing.status === next) {
      const unchanged = await db.leaveEncashment.update({ where: { id }, data: {}, include: ENCASHMENT_INCLUDE });
      return toRow(unchanged);
    }
    if (!VALID_TRANSITIONS[existing.status].includes(next)) {
      throw new Error(`Cannot transition encashment from ${existing.status} to ${next}`);
    }

    const year = existing.requestedDate.getUTCFullYear();
    const days = Number(existing.days);

    if (next === 'APPROVED') {
      const balance = await db.leaveBalance.findUnique({
        where: { employeeId_leaveTypeId_year: { employeeId: existing.employeeId, leaveTypeId: existing.leaveTypeId, year } },
      });
      if (!balance || Number(balance.remaining) < days) {
        throw new Error('Insufficient balance to approve this encashment');
      }
      await db.$transaction([
        db.leaveBalance.update({
          where: { id: balance.id },
          data: { used: { increment: days }, remaining: { decrement: days } },
        }),
        db.leaveLedgerEntry.create({
          data: {
            workspaceId,
            employeeId: existing.employeeId,
            leaveTypeId: existing.leaveTypeId,
            entryType: 'ENCASHMENT',
            days: -days,
            year,
            encashmentId: existing.id,
            note: 'Leave encashment approved',
          },
        }),
        db.leaveEncashment.update({ where: { id }, data: { status: 'APPROVED', rejectionReason: null } }),
      ]);
    } else if (existing.status === 'APPROVED' && (next === 'REJECTED' || next === 'PENDING')) {
      // MED-05: Reverting an APPROVED encashment restores the leave balance and records a ledger reversal
      const balance = await db.leaveBalance.findUnique({
        where: { employeeId_leaveTypeId_year: { employeeId: existing.employeeId, leaveTypeId: existing.leaveTypeId, year } },
      });
      if (balance) {
        await db.$transaction([
          db.leaveBalance.update({
            where: { id: balance.id },
            data: { used: { decrement: days }, remaining: { increment: days } },
          }),
          db.leaveLedgerEntry.create({
            data: {
              workspaceId,
              employeeId: existing.employeeId,
              leaveTypeId: existing.leaveTypeId,
              entryType: 'ENCASHMENT',
              days: days,
              year,
              encashmentId: existing.id,
              note: `Leave encashment approval reversed to ${next.toLowerCase()}`,
            },
          }),
          db.leaveEncashment.update({
            where: { id },
            data: { status: next, rejectionReason: next === 'REJECTED' ? rejectionReason || null : null },
          }),
        ]);
      } else {
        await db.leaveEncashment.update({
          where: { id },
          data: { status: next, rejectionReason: next === 'REJECTED' ? rejectionReason || null : null },
        });
      }
    } else {
      await db.leaveEncashment.update({
        where: { id },
        data: { status: next, rejectionReason: next === 'REJECTED' ? rejectionReason || null : null },
      });
    }

    const updated = await db.leaveEncashment.findFirstOrThrow({ where: { id }, include: ENCASHMENT_INCLUDE });

    // Tell the requester how their payout request was decided.
    if (updated.employee.userId && (next === 'APPROVED' || next === 'REJECTED')) {
      const symbol = payCurrencySymbol(updated.employee)
        ?? (await db.currency.findFirst({ where: { isBase: true, deletedAt: null }, select: { symbol: true } }))?.symbol
        ?? '';
      const amount = `${symbol}${(updated.amount / 100).toFixed(2)}`;
      notificationService
        .create(
          updated.employee.userId,
          `Encashment request ${next.toLowerCase()}`,
          next === 'APPROVED'
            ? `Your request to encash ${Number(updated.days)} day(s) of ${updated.leaveType.name} was approved. Your payout is ${amount}.`
            : `Your request to encash ${Number(updated.days)} day(s) of ${updated.leaveType.name} was rejected.`,
          db,
          { type: next === 'APPROVED' ? 'success' : 'error', category: 'leave', actionUrl: '/leave-encashment' },
        )
        .catch(() => null);
    }

    return toRow(updated);
  }

  /** Self-service cancel — only the requester, only while PENDING. */
  async cancel(id: string, actingEmployeeId: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.leaveEncashment.findFirst({ where: { id, workspaceId }, select: { employeeId: true, status: true } });
    if (!existing) throw new Error('Encashment request not found');
    if (existing.employeeId !== actingEmployeeId) throw Object.assign(new Error('You can only cancel your own request'), { statusCode: 403 });
    if (existing.status !== 'PENDING') throw new Error('Only pending requests can be cancelled');
    await db.leaveEncashment.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  /** Rows the viewer's scope actually permits them to write to — the guard for delete/bulk. */
  async idsInScope(ids: string[], viewer: EncashmentViewer, workspaceId: string, db: PrismaClient): Promise<string[]> {
    const rows = await db.leaveEncashment.findMany({
      where: { id: { in: ids }, workspaceId, ...scopeWhere(viewer) },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore' | 'approve' | 'reject', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'approve') {
      return this.bulkTransition(ids, 'APPROVED', workspaceId, db);
    }
    if (action === 'reject') {
      return this.bulkTransition(ids, 'REJECTED', workspaceId, db);
    }
    if (action === 'restore') {
      const res = await db.leaveEncashment.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.leaveEncashment.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  async bulkTransition(ids: string[], status: ApprovalStatus, workspaceId: string, db: PrismaClient): Promise<number> {
    let count = 0;
    for (const id of ids) {
      try {
        await this.transitionStatus(id, status, workspaceId, db);
        count++;
      } catch {
        // Skip records that fail validation during bulk processing
      }
    }
    return count;
  }
}

export const leaveEncashmentService = new LeaveEncashmentService();
