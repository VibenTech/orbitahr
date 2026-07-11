import type { Prisma, PrismaClient, LeaveStatus } from '@prisma/tenant-client';
import type { PermissionScope } from '../utils/permissionScope';

/* ────────────────────────────────────────────────────────────────────
   Leave service — enterprise (workspace-scoped) schema.
   Two-stage approval: PENDING_MANAGER → PENDING_HR → APPROVED. The
   reporting manager (scope 'team') clears stage 1; only 'all'-scope
   (HR/Admin) can clear the final stage — and may also fast-track
   straight from PENDING_MANAGER to APPROVED, skipping the manager.
   Balance is deducted only on the transition into APPROVED, never
   before. No employee.managerId → request starts at PENDING_HR
   directly (manager stage skipped).
──────────────────────────────────────────────────────────────────── */

const LEAVE_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true, departmentId: true, managerId: true } },
  leaveType: { select: { id: true, name: true, code: true, color: true, isPaid: true } },
} satisfies Prisma.LeaveRequestInclude;

type LeaveRequestWithRelations = Prisma.LeaveRequestGetPayload<{ include: typeof LEAVE_INCLUDE }>;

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
    status: STATUS_TO_ROW[r.status],
    appliedDate: r.appliedDate.toISOString(),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    deletedAt: r.deletedAt?.toISOString() ?? null,
  };
}

function startOfUtcDay(input: Date | string): Date {
  const d = new Date(input);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

function countDays(end: Date, start: Date, halfDay: boolean): number {
  const days = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  const total = Math.max(1, days);
  return halfDay ? Math.max(0.5, total - 0.5) : total;
}

export interface LeaveListFilters {
  employeeId?: string;
  status?: string;
  leaveTypeId?: string;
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
}

/** Allocated-days estimate for a balance that has never been touched — accrual-to-date if a policy exists. */
async function estimateAllocation(leaveTypeId: string, workspaceId: string, year: number, db: PrismaClient): Promise<number> {
  const policy =
    (await db.leavePolicy.findFirst({ where: { leaveTypeId, workspaceId, isActive: true, deletedAt: null } })) ??
    (await db.leavePolicy.findFirst({ where: { leaveTypeId, workspaceId: null, isActive: true, deletedAt: null } }));
  if (!policy) return 0;
  if (policy.accrualBasis === 'UPFRONT') return policy.maxBalance ? Number(policy.maxBalance) : 0;
  if (policy.accrualBasis === 'MONTHLY' && policy.accrualRate) {
    const now = new Date();
    const monthsElapsed = now.getFullYear() === year ? now.getMonth() + 1 : 12;
    return Math.round(Number(policy.accrualRate) * monthsElapsed * 100) / 100;
  }
  return 0;
}

async function ensureBalance(employeeId: string, leaveTypeId: string, year: number, workspaceId: string, db: PrismaClient) {
  const existing = await db.leaveBalance.findUnique({ where: { employeeId_leaveTypeId_year: { employeeId, leaveTypeId, year } } });
  if (existing) return existing;
  const allocated = await estimateAllocation(leaveTypeId, workspaceId, year, db);
  return db.leaveBalance.create({
    data: { workspaceId, employeeId, leaveTypeId, year, allocated, used: 0, carryOver: 0, remaining: allocated },
  });
}

export class LeaveService {
  async list(filters: LeaveListFilters, viewer: LeaveViewer, workspaceId: string, db: PrismaClient): Promise<LeaveRequestRow[]> {
    const where: Prisma.LeaveRequestWhereInput = { workspaceId, deletedAt: null };

    if (viewer.scope === 'own') {
      where.employeeId = viewer.employeeId ?? '__none__';
    } else if (viewer.scope === 'team') {
      where.employee = { OR: [{ id: viewer.employeeId ?? '__none__' }, { managerId: viewer.employeeId ?? '__none__' }] };
    } else if (viewer.scope === 'department') {
      where.employee = { OR: [{ id: viewer.employeeId ?? '__none__' }, { departmentId: viewer.departmentId ?? '__none__' }] };
    }

    if (filters.employeeId) where.employeeId = filters.employeeId;
    if (filters.leaveTypeId) where.leaveTypeId = filters.leaveTypeId;
    const status = normalizeStatus(filters.status);
    if (status) where.status = status;

    const rows = await db.leaveRequest.findMany({
      where,
      include: LEAVE_INCLUDE,
      orderBy: { appliedDate: 'desc' },
      take: 500,
    });
    return rows.map(toRow);
  }

  async getById(id: string, viewer: LeaveViewer, workspaceId: string, db: PrismaClient): Promise<LeaveRequestRow | null> {
    const r = await db.leaveRequest.findFirst({ where: { id, workspaceId, deletedAt: null }, include: LEAVE_INCLUDE });
    if (!r) return null;
    if (viewer.scope === 'own' && r.employeeId !== viewer.employeeId) return null;
    return toRow(r);
  }

  async create(input: CreateLeaveInput, actingEmployeeId: string, workspaceId: string, db: PrismaClient): Promise<LeaveRequestRow> {
    const employeeId = input.employeeId || actingEmployeeId;
    if (!employeeId) throw new Error('Employee is required');
    if (!input.leaveTypeId) throw new Error('Leave type is required');
    if (!input.startDate || !input.endDate) throw new Error('Start and end date are required');

    const leaveType = await db.leaveType.findFirst({ where: { id: input.leaveTypeId, deletedAt: null } });
    if (!leaveType) throw new Error('Leave type not found');

    // No reporting manager on file → skip straight to the HR stage.
    const employee = await db.employee.findFirst({ where: { id: employeeId, workspaceId }, select: { managerId: true } });

    const startDate = startOfUtcDay(input.startDate);
    const endDate = startOfUtcDay(input.endDate);
    if (endDate < startDate) throw new Error('End date must be on or after start date');
    const days = countDays(endDate, startDate, input.halfDay ?? false);

    const leaveRequest = await db.leaveRequest.create({
      data: {
        workspaceId,
        employeeId,
        leaveTypeId: input.leaveTypeId,
        startDate,
        endDate,
        days,
        halfDay: input.halfDay ?? false,
        reason: input.reason,
        status: employee?.managerId ? 'PENDING_MANAGER' : 'PENDING_HR',
      },
      include: LEAVE_INCLUDE,
    });
    return toRow(leaveRequest);
  }

  async update(
    id: string,
    patch: Record<string, unknown>,
    workspaceId: string,
    actingEmployeeId: string | null,
    actingScope: PermissionScope | null,
    db: PrismaClient,
  ): Promise<LeaveRequestRow> {
    const existing = await db.leaveRequest.findFirst({ where: { id, workspaceId }, select: { id: true, status: true, employeeId: true, leaveTypeId: true, days: true, startDate: true } });
    if (!existing) throw new Error('Leave request not found');

    const status = normalizeStatus(patch.status);
    if (status) {
      return this.transitionStatus(existing, status, actingEmployeeId, actingScope, workspaceId, db);
    }

    const data: Prisma.LeaveRequestUpdateInput = {};
    if (typeof patch.reason === 'string') data.reason = patch.reason;
    if (typeof patch.halfDay === 'boolean') data.halfDay = patch.halfDay;
    if (typeof patch.startDate === 'string') data.startDate = startOfUtcDay(patch.startDate);
    if (typeof patch.endDate === 'string') data.endDate = startOfUtcDay(patch.endDate);
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const leaveRequest = await db.leaveRequest.update({ where: { id }, data, include: LEAVE_INCLUDE });
    return toRow(leaveRequest);
  }

  /** Deducts LeaveBalance + writes a CONSUMPTION ledger entry, then marks the request fully APPROVED. The one place balance ever leaves an employee's pool. */
  private async finalizeApproval(
    existing: { id: string; employeeId: string; leaveTypeId: string; days: Prisma.Decimal; startDate: Date },
    actingEmployeeId: string | null,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<LeaveRequestRow> {
    const year = existing.startDate.getUTCFullYear();
    const days = Number(existing.days);
    const balance = await ensureBalance(existing.employeeId, existing.leaveTypeId, year, workspaceId, db);
    await db.$transaction([
      db.leaveBalance.update({
        where: { id: balance.id },
        data: { used: { increment: days }, remaining: { decrement: days } },
      }),
      db.leaveLedgerEntry.create({
        data: {
          workspaceId, employeeId: existing.employeeId, leaveTypeId: existing.leaveTypeId,
          entryType: 'CONSUMPTION', days: -days, year, leaveRequestId: existing.id,
          note: 'Leave request approved',
        },
      }),
    ]);
    const leaveRequest = await db.leaveRequest.update({
      where: { id: existing.id },
      data: { status: 'APPROVED', hrApprovedBy: actingEmployeeId, hrApprovedAt: new Date() },
      include: LEAVE_INCLUDE,
    });
    return toRow(leaveRequest);
  }

  /** Reverses a previously-deducted balance (cancel/reject after full approval) — mirror image of finalizeApproval. */
  private async reverseApproval(
    existing: { id: string; employeeId: string; leaveTypeId: string; days: Prisma.Decimal; startDate: Date },
    next: 'CANCELLED' | 'REJECTED',
    workspaceId: string,
    db: PrismaClient,
  ): Promise<void> {
    const year = existing.startDate.getUTCFullYear();
    const days = Number(existing.days);
    const balance = await ensureBalance(existing.employeeId, existing.leaveTypeId, year, workspaceId, db);
    await db.$transaction([
      db.leaveBalance.update({
        where: { id: balance.id },
        data: { used: { decrement: days }, remaining: { increment: days } },
      }),
      db.leaveLedgerEntry.create({
        data: {
          workspaceId, employeeId: existing.employeeId, leaveTypeId: existing.leaveTypeId,
          entryType: 'REVERSAL', days, year, leaveRequestId: existing.id,
          note: `Leave request ${next.toLowerCase()}`,
        },
      }),
    ]);
  }

  private async transitionStatus(
    existing: { id: string; status: LeaveStatus; employeeId: string; leaveTypeId: string; days: Prisma.Decimal; startDate: Date },
    next: LeaveStatus,
    actingEmployeeId: string | null,
    actingScope: PermissionScope | null,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<LeaveRequestRow> {
    if (existing.status === next) {
      const unchanged = await db.leaveRequest.update({ where: { id: existing.id }, data: {}, include: LEAVE_INCLUDE });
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
      if (existing.status === 'PENDING_HR') {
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
      } else if (existing.status !== 'PENDING_MANAGER' && existing.status !== 'PENDING_HR') {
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
    const existing = await db.leaveRequest.findFirst({
      where: { id, workspaceId },
      select: { id: true, status: true, employeeId: true, leaveTypeId: true, days: true, startDate: true },
    });
    if (!existing) throw new Error('Leave request not found');
    return this.transitionStatus(existing, 'CANCELLED', null, null, workspaceId, db);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.leaveRequest.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Leave request not found');
    await db.leaveRequest.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.leaveRequest.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.leaveRequest.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }
}

export const leaveService = new LeaveService();
