import type { Prisma, PrismaClient, LeaveStatus, LeavePolicy } from '@prisma/tenant-client';
import type { PermissionScope } from '../utils/permissionScope';
import { emailService } from './emailService';
import { isEmailNotificationEnabled } from './emailPreferences';
import { NotificationService } from './notificationService';
import { serializableTransaction } from '../utils/serializableTransaction';
import {
  assertLeavePolicy,
  assertNoOverlap,
  countLeaveDays,
  isBalanceTracked,
  resolveLeavePolicy,
  startOfUtcDay,
} from './leaveRules';

type LeaveDb = PrismaClient | Prisma.TransactionClient;

/* ────────────────────────────────────────────────────────────────────
   Leave service — enterprise (workspace-scoped) schema.
   Two-stage approval: PENDING_MANAGER → PENDING_HR → APPROVED. The
   reporting manager (scope 'team') clears stage 1; only 'all'-scope
   (HR/Admin) can clear the final stage — and may also fast-track
   straight from PENDING_MANAGER to APPROVED, skipping the manager.
   Balance is deducted only on the transition into APPROVED, never
   before. No employee.managerId → request starts at PENDING_HR
   directly (manager stage skipped).

   LeavePolicy rules (waiting period, notice, caps, eligibility,
   auto-approval) are enforced at submission time — see leaveRules.ts.
   A policy with requiresApproval: false approves on submission and
   deducts immediately, skipping both stages.
──────────────────────────────────────────────────────────────────── */

const notificationService = new NotificationService();

const LEAVE_INCLUDE = {
  employee: {
    select: {
      id: true, firstName: true, lastName: true, email: true, userId: true,
      departmentId: true, managerId: true, employmentType: true, startDate: true,
    },
  },
  leaveType: { select: { id: true, name: true, code: true, color: true, isPaid: true } },
} satisfies Prisma.LeaveRequestInclude;

type LeaveRequestWithRelations = Prisma.LeaveRequestGetPayload<{ include: typeof LEAVE_INCLUDE }>;

/** Fields every internal transition helper needs to act on a request. */
const TRANSITION_SELECT = {
  id: true, status: true, employeeId: true, leaveTypeId: true, days: true, startDate: true, endDate: true,
} satisfies Prisma.LeaveRequestSelect;

type TransitionRecord = Prisma.LeaveRequestGetPayload<{ select: typeof TRANSITION_SELECT }>;

const STATUS_TO_ROW: Record<LeaveStatus, string> = {
  PENDING: 'pending',
  PENDING_MANAGER: 'pending_manager',
  PENDING_HR: 'pending_hr',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
};
const ROW_TO_STATUS: Record<string, LeaveStatus> = {
  pending: 'PENDING',
  pending_manager: 'PENDING_MANAGER',
  pending_hr: 'PENDING_HR',
  approved: 'APPROVED',
  rejected: 'REJECTED',
  cancelled: 'CANCELLED',
};

function normalizeStatus(input: unknown): LeaveStatus | undefined {
  if (typeof input !== 'string') return undefined;
  const upper = input.trim().toUpperCase();
  if (['PENDING', 'PENDING_MANAGER', 'PENDING_HR', 'APPROVED', 'REJECTED', 'CANCELLED'].includes(upper)) {
    return upper as LeaveStatus;
  }
  return ROW_TO_STATUS[input.trim().toLowerCase()];
}

export interface LeaveRequestRow {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveTypeId: string;
  type: string;
  color: string;
  isPaid: boolean;
  startDate: string;
  endDate: string;
  days: number;
  halfDay: boolean;
  reason: string | null;
  documentUrl: string | null;
  status: string;
  appliedDate: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(r: LeaveRequestWithRelations): LeaveRequestRow {
  return {
    id: r.id,
    employeeId: r.employeeId,
    employeeName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
    leaveTypeId: r.leaveTypeId,
    type: r.leaveType.name,
    color: r.leaveType.color,
    isPaid: r.leaveType.isPaid,
    startDate: r.startDate.toISOString(),
    endDate: r.endDate.toISOString(),
    days: Number(r.days),
    halfDay: r.halfDay,
    reason: r.reason,
    documentUrl: r.documentUrl,
    status: STATUS_TO_ROW[r.status],
    appliedDate: r.appliedDate.toISOString(),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    deletedAt: r.deletedAt?.toISOString() ?? null,
  };
}

const fmtDay = (d: Date) => d.toISOString().slice(0, 10);

export interface LeaveListFilters {
  employeeId?: string;
  status?: string;
  leaveTypeId?: string;
  /** Page size, 1–500 (default 500 — the module lists client-side today). */
  limit?: number;
  offset?: number;
}

export interface LeaveListResult {
  items: LeaveRequestRow[];
  total: number;
  limit: number;
  offset: number;
}

export interface LeaveViewer {
  employeeId: string | null;
  departmentId: string | null;
  scope: PermissionScope;
}

export interface CreateLeaveInput {
  employeeId?: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  halfDay?: boolean;
  reason?: string;
  documentUrl?: string;
}

/** Allocated-days estimate for a balance that has never been touched — accrual-to-date if a policy exists. */
async function estimateAllocation(policy: LeavePolicy | null, year: number): Promise<number> {
  if (!policy) return 0;
  if (policy.accrualBasis === 'UPFRONT') return policy.maxBalance ? Number(policy.maxBalance) : 0;
  if (policy.accrualBasis === 'MONTHLY' && policy.accrualRate) {
    const now = new Date();
    const monthsElapsed = now.getFullYear() === year ? now.getMonth() + 1 : 12;
    return Math.round(Number(policy.accrualRate) * monthsElapsed * 100) / 100;
  }
  return 0;
}

async function ensureBalance(
  employeeId: string,
  leaveTypeId: string,
  year: number,
  workspaceId: string,
  policy: LeavePolicy | null,
  db: LeaveDb,
) {
  const existing = await db.leaveBalance.findUnique({ where: { employeeId_leaveTypeId_year: { employeeId, leaveTypeId, year } } });
  if (existing) return existing;
  const allocated = await estimateAllocation(policy, year);
  return db.leaveBalance.upsert({
    where: { employeeId_leaveTypeId_year: { employeeId, leaveTypeId, year } },
    update: {},
    create: { workspaceId, employeeId, leaveTypeId, year, allocated, used: 0, carryOver: 0, remaining: allocated },
  });
}

/**
 * Row-visibility predicate for the viewer's scope. Returned as a standalone
 * constraint so callers can place it in `where.AND` — a caller-supplied filter
 * (e.g. `?employeeId=`) then *intersects* with it instead of overwriting it.
 * Assigning scope directly onto `where.employeeId` is how the own-scope filter
 * used to be silently replaced by the query string.
 */
function scopeWhere(viewer: LeaveViewer): Prisma.LeaveRequestWhereInput {
  if (viewer.scope === 'own') return { employeeId: viewer.employeeId ?? '__none__' };
  if (viewer.scope === 'team') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { managerId: viewer.employeeId ?? '__none__' }] } };
  }
  if (viewer.scope === 'department') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { departmentId: viewer.departmentId ?? '__none__' }] } };
  }
  return {};
}

export class LeaveService {
  async list(filters: LeaveListFilters, viewer: LeaveViewer, workspaceId: string, db: PrismaClient): Promise<LeaveListResult> {
    const where: Prisma.LeaveRequestWhereInput = {
      workspaceId,
      deletedAt: null,
      AND: [scopeWhere(viewer)],
    };

    if (filters.employeeId) where.employeeId = filters.employeeId;
    if (filters.leaveTypeId) where.leaveTypeId = filters.leaveTypeId;
    const status = normalizeStatus(filters.status);
    if (status) where.status = status;

    const limit = Math.min(Math.max(filters.limit ?? 500, 1), 500);
    const offset = Math.max(filters.offset ?? 0, 0);

    const [rows, total] = await Promise.all([
      db.leaveRequest.findMany({
        where,
        include: LEAVE_INCLUDE,
        orderBy: { appliedDate: 'desc' },
        skip: offset,
        take: limit,
      }),
      db.leaveRequest.count({ where }),
    ]);
    return { items: rows.map(toRow), total, limit, offset };
  }

  async getById(id: string, viewer: LeaveViewer, workspaceId: string, db: PrismaClient): Promise<LeaveRequestRow | null> {
    // Scope is enforced in the query itself, so team/department viewers are
    // bounded too — previously only `own` was checked, letting a team-scoped
    // manager read any row in the workspace by id.
    const r = await db.leaveRequest.findFirst({
      where: { id, workspaceId, deletedAt: null, AND: [scopeWhere(viewer)] },
      include: LEAVE_INCLUDE,
    });
    if (!r) return null;
    return toRow(r);
  }

  async create(input: CreateLeaveInput, actingEmployeeId: string, workspaceId: string, db: PrismaClient): Promise<LeaveRequestRow> {
    const employeeId = input.employeeId || actingEmployeeId;
    if (!employeeId) throw new Error('Employee is required');
    if (!input.leaveTypeId) throw new Error('Leave type is required');
    if (!input.startDate || !input.endDate) throw new Error('Start and end date are required');

    const leaveType = await db.leaveType.findFirst({ where: { id: input.leaveTypeId, deletedAt: null } });
    if (!leaveType) throw new Error('Leave type not found');
    if (!leaveType.isActive) throw new Error(`${leaveType.name} is not currently available`);

    const employee = await db.employee.findFirst({
      where: { id: employeeId, workspaceId },
      select: { id: true, managerId: true, startDate: true, employmentType: true, departmentId: true },
    });
    if (!employee) throw new Error('Employee not found');

    const startDate = startOfUtcDay(input.startDate);
    const endDate = startOfUtcDay(input.endDate);
    if (endDate < startDate) throw new Error('End date must be on or after start date');

    const days = await countLeaveDays(startDate, endDate, input.halfDay ?? false, workspaceId, db);

    await assertNoOverlap(employeeId, startDate, endDate, workspaceId, db);

    const policy = await resolveLeavePolicy(input.leaveTypeId, workspaceId, db);
    await assertLeavePolicy(
      policy,
      employee,
      {
        leaveTypeId: input.leaveTypeId,
        leaveTypeName: leaveType.name,
        startDate,
        endDate,
        days,
        documentUrl: input.documentUrl,
      },
      workspaceId,
      db,
    );

    // A policy that doesn't require approval is honoured literally: the
    // request is approved and the balance deducted on submission.
    const autoApprove = !!policy && !policy.requiresApproval;

    const row = await serializableTransaction(db, async (tx) => {
      const leaveRequest = await tx.leaveRequest.create({
        data: {
          workspaceId,
          employeeId,
          leaveTypeId: input.leaveTypeId,
          startDate,
          endDate,
          days,
          halfDay: input.halfDay ?? false,
          reason: input.reason,
          documentUrl: input.documentUrl?.trim() || null,
          status: autoApprove ? 'PENDING_HR' : employee.managerId ? 'PENDING_MANAGER' : 'PENDING_HR',
        },
        include: LEAVE_INCLUDE,
      });

      if (autoApprove) {
        return this.finalizeApproval(leaveRequest, null, workspaceId, tx);
      }
      return toRow(leaveRequest);
    });
    if (autoApprove) {
      await this.notifyCommittedDecision(row.id, 'APPROVED', db).catch(() => null);
      return row;
    }

    // Tell the approver there's something waiting on them.
    if (employee.managerId) {
      const manager = await db.employee.findFirst({ where: { id: employee.managerId }, select: { userId: true } });
      if (manager?.userId) {
        notificationService.leavePendingManagerApproval(
          manager.userId,
          row.employeeName,
          leaveType.name,
          days,
          db,
        );
      }
    }

    return row;
  }

  async update(
    id: string,
    patch: Record<string, unknown>,
    workspaceId: string,
    actingEmployeeId: string | null,
    actingScope: PermissionScope | null,
    db: PrismaClient,
  ): Promise<LeaveRequestRow> {
    const status = normalizeStatus(patch.status);
    if (status) {
      const existing = await db.leaveRequest.findFirst({ where: { id, workspaceId }, select: TRANSITION_SELECT });
      if (!existing) throw new Error('Leave request not found');
      return this.transitionStatus(existing, status, actingEmployeeId, actingScope, workspaceId, db);
    }
    return serializableTransaction(db, (tx) => this.updateFields(id, patch, workspaceId, tx));
  }

  private async updateFields(
    id: string,
    patch: Record<string, unknown>,
    workspaceId: string,
    db: LeaveDb,
  ): Promise<LeaveRequestRow> {
    const existing = await db.leaveRequest.findFirst({ where: { id, workspaceId }, select: TRANSITION_SELECT });
    if (!existing) throw new Error('Leave request not found');

    const data: Prisma.LeaveRequestUpdateInput = {};
    if (typeof patch.reason === 'string') data.reason = patch.reason;
    if (typeof patch.documentUrl === 'string') data.documentUrl = patch.documentUrl.trim() || null;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') {
      if (existing.status === 'APPROVED') {
        await this.reverseApproval(existing, 'CANCELLED', workspaceId, db);
        data.status = 'CANCELLED';
      }
      data.deletedAt = new Date();
    }

    // Any change to the date range or half-day flag re-derives `days` — the
    // stored count (and therefore any later balance deduction) must always
    // match the dates actually stored, and must re-clear the policy rules.
    const datesTouched =
      typeof patch.startDate === 'string' || typeof patch.endDate === 'string' || typeof patch.halfDay === 'boolean';

    if (datesTouched) {
      if (existing.status === 'APPROVED') {
        throw new Error('Cancel this request before changing the dates of an approved leave');
      }
      const startDate = typeof patch.startDate === 'string' ? startOfUtcDay(patch.startDate) : startOfUtcDay(existing.startDate);
      const endDate = typeof patch.endDate === 'string' ? startOfUtcDay(patch.endDate) : startOfUtcDay(existing.endDate);
      if (endDate < startDate) throw new Error('End date must be on or after start date');

      const halfDay = typeof patch.halfDay === 'boolean' ? patch.halfDay : undefined;
      const current = await db.leaveRequest.findFirstOrThrow({ where: { id }, select: { halfDay: true } });
      const effectiveHalfDay = halfDay ?? current.halfDay;

      const days = await countLeaveDays(startDate, endDate, effectiveHalfDay, workspaceId, db);
      await assertNoOverlap(existing.employeeId, startDate, endDate, workspaceId, db, id);

      const [employee, leaveType] = await Promise.all([
        db.employee.findFirstOrThrow({
          where: { id: existing.employeeId },
          select: { id: true, startDate: true, employmentType: true, departmentId: true },
        }),
        db.leaveType.findFirstOrThrow({ where: { id: existing.leaveTypeId }, select: { name: true } }),
      ]);
      const policy = await resolveLeavePolicy(existing.leaveTypeId, workspaceId, db);
      await assertLeavePolicy(
        policy,
        employee,
        {
          leaveTypeId: existing.leaveTypeId,
          leaveTypeName: leaveType.name,
          startDate,
          endDate,
          days,
          documentUrl: typeof patch.documentUrl === 'string' ? patch.documentUrl : undefined,
          excludeRequestId: id,
        },
        workspaceId,
        db,
      );

      data.startDate = startDate;
      data.endDate = endDate;
      data.days = days;
      data.halfDay = effectiveHalfDay;
    }

    const leaveRequest = await db.leaveRequest.update({ where: { id }, data, include: LEAVE_INCLUDE });
    return toRow(leaveRequest);
  }

  /** Deducts LeaveBalance + writes a CONSUMPTION ledger entry, then marks the request fully APPROVED. The one place balance ever leaves an employee's pool. */
  private async finalizeApproval(
    existing: TransitionRecord,
    actingEmployeeId: string | null,
    workspaceId: string,
    db: LeaveDb,
  ): Promise<LeaveRequestRow> {
    const year = existing.startDate.getUTCFullYear();
    const days = Number(existing.days);
    const policy = await resolveLeavePolicy(existing.leaveTypeId, workspaceId, db);

    // ON_REQUEST types (unpaid, case-by-case) and types with no policy carry no
    // standing entitlement, so there is no pool to check or draw down.
    if (isBalanceTracked(policy)) {
      const balance = await ensureBalance(existing.employeeId, existing.leaveTypeId, year, workspaceId, policy, db);
      const remaining = Number(balance.remaining);
      if (remaining < days) {
        throw new Error(`Insufficient leave balance — ${remaining} day(s) remaining, ${days} requested`);
      }
      const debited = await db.leaveBalance.updateMany({
        where: { id: balance.id, remaining: { gte: days } },
        data: { used: { increment: days }, remaining: { decrement: days } },
      });
      if (debited.count !== 1) throw new Error('Insufficient leave balance');
      await db.leaveLedgerEntry.create({
        data: {
          workspaceId, employeeId: existing.employeeId, leaveTypeId: existing.leaveTypeId,
          entryType: 'CONSUMPTION', days: -days, year, leaveRequestId: existing.id,
          balanceAfter: remaining - days,
          note: 'Leave request approved',
        },
      });
    }

    const leaveRequest = await db.leaveRequest.update({
      where: { id: existing.id },
      data: { status: 'APPROVED', hrApprovedBy: actingEmployeeId, hrApprovedAt: new Date() },
      include: LEAVE_INCLUDE,
    });
    return toRow(leaveRequest);
  }

  /**
   * Reverses a previously-deducted balance (cancel/reject after full approval).
   * Driven by the ledger rather than by the request's status so it can never
   * credit back days that were never deducted (ON_REQUEST types), and can never
   * double-credit if called twice.
   */
  private async reverseApproval(
    existing: TransitionRecord,
    next: 'CANCELLED' | 'REJECTED',
    workspaceId: string,
    db: LeaveDb,
  ): Promise<void> {
    const [consumed, alreadyReversed] = await Promise.all([
      db.leaveLedgerEntry.findFirst({ where: { leaveRequestId: existing.id, entryType: 'CONSUMPTION' } }),
      db.leaveLedgerEntry.findFirst({ where: { leaveRequestId: existing.id, entryType: 'REVERSAL' } }),
    ]);
    if (!consumed || alreadyReversed) return;

    const days = Math.abs(Number(consumed.days));
    const year = consumed.year;
    const balance = await db.leaveBalance.findUnique({
      where: { employeeId_leaveTypeId_year: { employeeId: existing.employeeId, leaveTypeId: existing.leaveTypeId, year } },
    });
    if (!balance) return;

    await db.leaveBalance.update({
      where: { id: balance.id },
      data: { used: { decrement: days }, remaining: { increment: days } },
    });
    await db.leaveLedgerEntry.create({
      data: {
        workspaceId, employeeId: existing.employeeId, leaveTypeId: existing.leaveTypeId,
        entryType: 'REVERSAL', days, year, leaveRequestId: existing.id,
        balanceAfter: Number(balance.remaining) + days,
        note: `Leave request ${next.toLowerCase()}`,
      },
    });
  }

  /** Email + in-app notification to the requester when their request is decided. */
  private notifyDecision(request: LeaveRequestWithRelations, outcome: 'APPROVED' | 'REJECTED', db: PrismaClient): void {
    const { employee, leaveType } = request;
    const start = fmtDay(request.startDate);
    const end = fmtDay(request.endDate);

    if (employee.userId) {
      if (outcome === 'APPROVED') {
        notificationService.leaveApproved(employee.userId, leaveType.name, start, end, db);
      } else {
        notificationService.leaveRejected(employee.userId, leaveType.name, request.reason ?? '', db);
      }
    }

    if (employee.email) {
      void isEmailNotificationEnabled(db, 'leave_decision').then((enabled) => {
        if (!enabled) return null;
        return outcome === 'APPROVED'
          ? emailService.sendLeaveApproved(employee.email, employee.firstName, leaveType.name, start, end, db)
          : emailService.sendLeaveRejected(employee.email, employee.firstName, leaveType.name, start, end, request.reason ?? undefined, db);
      }).catch(() => null);
    }
  }

  private async notifyCommittedDecision(id: string, outcome: 'APPROVED' | 'REJECTED', db: PrismaClient): Promise<void> {
    const request = await db.leaveRequest.findFirstOrThrow({ where: { id }, include: LEAVE_INCLUDE });
    this.notifyDecision(request, outcome, db);
  }

  private async transitionStatus(
    existing: TransitionRecord,
    next: LeaveStatus,
    actingEmployeeId: string | null,
    actingScope: PermissionScope | null,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<LeaveRequestRow> {
    const result = await serializableTransaction(db, async (tx) => {
      const current = await tx.leaveRequest.findFirst({
        where: { id: existing.id, workspaceId, deletedAt: null }, select: TRANSITION_SELECT,
      });
      if (!current) throw new Error('Leave request not found');
      const row = await this.applyTransition(current, next, actingEmployeeId, actingScope, workspaceId, tx);
      return { row, changed: current.status !== next };
    });
    if (result.changed && (result.row.status === 'approved' || result.row.status === 'rejected')) {
      await this.notifyCommittedDecision(existing.id, result.row.status === 'approved' ? 'APPROVED' : 'REJECTED', db).catch(() => null);
    }
    return result.row;
  }

  private async applyTransition(
    existing: TransitionRecord,
    next: LeaveStatus,
    actingEmployeeId: string | null,
    actingScope: PermissionScope | null,
    workspaceId: string,
    db: LeaveDb,
  ): Promise<LeaveRequestRow> {
    if (existing.status === next) {
      const unchanged = await db.leaveRequest.findFirstOrThrow({ where: { id: existing.id }, include: LEAVE_INCLUDE });
      return toRow(unchanged);
    }

    if (next === 'APPROVED') {
      if (existing.status === 'PENDING_MANAGER') {
        // 'all' scope (HR/Admin) fast-tracks straight through; anything narrower only clears stage 1.
        if (actingScope === 'all') return this.finalizeApproval(existing, actingEmployeeId, workspaceId, db);
        const updated = await db.leaveRequest.update({
          where: { id: existing.id },
          data: { status: 'PENDING_HR', managerApprovedBy: actingEmployeeId, managerApprovedAt: new Date() },
          include: LEAVE_INCLUDE,
        });
        return toRow(updated);
      }
      if (existing.status === 'PENDING_HR' || existing.status === 'PENDING') {
        if (actingScope !== 'all') throw new Error('This request has already moved to HR review — only HR can act on it now');
        return this.finalizeApproval(existing, actingEmployeeId, workspaceId, db);
      }
      throw new Error(`Cannot approve a request that is already ${existing.status.toLowerCase()}`);
    }

    if (next === 'REJECTED') {
      if (existing.status === 'APPROVED') {
        await this.reverseApproval(existing, 'REJECTED', workspaceId, db);
      } else if (existing.status === 'PENDING_HR' && actingScope !== 'all') {
        throw new Error('This request has already moved to HR review — only HR can act on it now');
      } else if (existing.status !== 'PENDING_MANAGER' && existing.status !== 'PENDING_HR' && existing.status !== 'PENDING') {
        throw new Error(`Cannot reject a request that is already ${existing.status.toLowerCase()}`);
      }
      const updated = await db.leaveRequest.update({ where: { id: existing.id }, data: { status: 'REJECTED' }, include: LEAVE_INCLUDE });
      return toRow(updated);
    }

    if (next === 'CANCELLED') {
      if (existing.status === 'APPROVED') {
        await this.reverseApproval(existing, 'CANCELLED', workspaceId, db);
      }
      const updated = await db.leaveRequest.update({ where: { id: existing.id }, data: { status: 'CANCELLED' }, include: LEAVE_INCLUDE });
      return toRow(updated);
    }

    throw new Error(`Unsupported status transition to ${next}`);
  }

  async cancel(id: string, workspaceId: string, db: PrismaClient): Promise<LeaveRequestRow> {
    const existing = await db.leaveRequest.findFirst({ where: { id, workspaceId }, select: TRANSITION_SELECT });
    if (!existing) throw new Error('Leave request not found');
    return this.transitionStatus(existing, 'CANCELLED', null, null, workspaceId, db);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    await serializableTransaction(db, async (tx) => {
      const existing = await tx.leaveRequest.findFirst({ where: { id, workspaceId, deletedAt: null }, select: TRANSITION_SELECT });
      if (!existing) throw new Error('Leave request not found');
      if (existing.status === 'APPROVED') await this.reverseApproval(existing, 'CANCELLED', workspaceId, tx);
      // Keep the terminal status on restore; the balance has already been refunded.
      await tx.leaveRequest.update({ where: { id }, data: { deletedAt: new Date(), ...(existing.status === 'APPROVED' ? { status: 'CANCELLED' as const } : {}) } });
    });
  }

  /** Rows the viewer's scope actually permits them to write to — the guard for delete/bulk. */
  async idsInScope(ids: string[], viewer: LeaveViewer, workspaceId: string, db: PrismaClient): Promise<string[]> {
    const where: Prisma.LeaveRequestWhereInput = { id: { in: ids }, workspaceId };

    if (viewer.scope === 'own') {
      where.employeeId = viewer.employeeId ?? '__none__';
    } else if (viewer.scope === 'team') {
      where.employee = { OR: [{ id: viewer.employeeId ?? '__none__' }, { managerId: viewer.employeeId ?? '__none__' }] };
    } else if (viewer.scope === 'department') {
      where.employee = { OR: [{ id: viewer.employeeId ?? '__none__' }, { departmentId: viewer.departmentId ?? '__none__' }] };
    }

    const rows = await db.leaveRequest.findMany({ where, select: { id: true } });
    return rows.map((r) => r.id);
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.leaveRequest.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    return serializableTransaction(db, async (tx) => {
      const rows = await tx.leaveRequest.findMany({
        where: { id: { in: ids }, workspaceId, deletedAt: null }, select: TRANSITION_SELECT,
      });
      const approved = rows.filter((row) => row.status === 'APPROVED');
      for (const row of approved) await this.reverseApproval(row, 'CANCELLED', workspaceId, tx);
      if (approved.length > 0) {
        await tx.leaveRequest.updateMany({ where: { id: { in: approved.map((row) => row.id) }, workspaceId }, data: { status: 'CANCELLED' } });
      }
      const result = await tx.leaveRequest.updateMany({
        where: { id: { in: rows.map((row) => row.id) }, workspaceId }, data: { deletedAt: new Date() },
      });
      return result.count;
    });
  }
}

export const leaveService = new LeaveService();
