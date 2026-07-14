import type { Prisma, PrismaClient, ApprovalStatus } from '@prisma/tenant-client';
import type { PermissionScope } from '../utils/permissionScope';
import { NotificationService } from './notificationService';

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
  employee: { select: { id: true, firstName: true, lastName: true, userId: true, departmentId: true, managerId: true } },
  leaveType: { select: { id: true, name: true, code: true, color: true } },
} satisfies Prisma.LeaveEncashmentInclude;

type EncashmentWithRelations = Prisma.LeaveEncashmentGetPayload<{ include: typeof ENCASHMENT_INCLUDE }>;

const VALID_TRANSITIONS: Record<ApprovalStatus, ApprovalStatus[]> = {
  PENDING: ['APPROVED', 'REJECTED'],
  APPROVED: [],
  REJECTED: [],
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
  ratePerDay: number;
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

export class LeaveEncashmentService {
  async list(filters: EncashmentListFilters, viewer: EncashmentViewer, workspaceId: string, db: PrismaClient): Promise<LeaveEncashmentRow[]> {
    const where: Prisma.LeaveEncashmentWhereInput = { workspaceId, deletedAt: null, ...scopeWhere(viewer) };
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
    const e = await db.leaveEncashment.findFirst({ where: { id, workspaceId, deletedAt: null }, include: ENCASHMENT_INCLUDE });
    if (!e) return null;
    if (viewer.scope === 'own' && e.employeeId !== viewer.employeeId) return null;
    return toRow(e);
  }

  async create(input: CreateEncashmentInput, actingEmployeeId: string, workspaceId: string, db: PrismaClient): Promise<LeaveEncashmentRow> {
    const employeeId = input.employeeId || actingEmployeeId;
    if (!employeeId) throw new Error('Employee is required');
    if (!input.leaveTypeId) throw new Error('Leave type is required');
    if (!input.days || input.days <= 0) throw new Error('Days must be greater than zero');
    if (!input.ratePerDay || input.ratePerDay <= 0) throw new Error('Rate per day must be greater than zero');

    const leaveType = await db.leaveType.findFirst({ where: { id: input.leaveTypeId, deletedAt: null } });
    if (!leaveType) throw new Error('Leave type not found');
    if (!leaveType.isEncashable) throw new Error(`${leaveType.name} is not eligible for encashment`);

    const year = new Date().getUTCFullYear();
    const balance = await db.leaveBalance.findUnique({
      where: { employeeId_leaveTypeId_year: { employeeId, leaveTypeId: input.leaveTypeId, year } },
    });
    const remaining = balance ? Number(balance.remaining) : 0;
    if (remaining < input.days) {
      throw new Error(`Insufficient balance. You have ${remaining} day(s) remaining.`);
    }

    // Stored in cents; `input.ratePerDay` arrives in major currency units (dollars).
    const ratePerDayCents = Math.round(input.ratePerDay * 100);
    const amountCents = Math.round(ratePerDayCents * input.days);
    const encashment = await db.leaveEncashment.create({
      data: {
        workspaceId,
        employeeId,
        leaveTypeId: input.leaveTypeId,
        days: input.days,
        ratePerDay: ratePerDayCents,
        amount: amountCents,
        status: 'PENDING',
      },
      include: ENCASHMENT_INCLUDE,
    });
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
    const status = normalizeStatus(patch.status);
    if (!status) throw new Error('A valid status (pending, approved, or rejected) is required');
    return this.transitionStatus(id, status, workspaceId, db);
  }

  async transitionStatus(id: string, next: ApprovalStatus, workspaceId: string, db: PrismaClient): Promise<LeaveEncashmentRow> {
    const existing = await db.leaveEncashment.findFirst({
      where: { id, workspaceId },
      select: { id: true, status: true, employeeId: true, leaveTypeId: true, days: true },
    });
    if (!existing) throw new Error('Encashment request not found');
    if (existing.status === next) {
      const unchanged = await db.leaveEncashment.update({ where: { id }, data: {}, include: ENCASHMENT_INCLUDE });
      return toRow(unchanged);
    }
    if (!VALID_TRANSITIONS[existing.status].includes(next)) {
      throw new Error(`Cannot transition encashment from ${existing.status} to ${next}`);
    }

    if (next === 'APPROVED') {
      const year = new Date().getUTCFullYear();
      const days = Number(existing.days);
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
        db.leaveEncashment.update({ where: { id }, data: { status: 'APPROVED' } }),
      ]);
    } else {
      await db.leaveEncashment.update({ where: { id }, data: { status: next } });
    }

    const updated = await db.leaveEncashment.findFirstOrThrow({ where: { id }, include: ENCASHMENT_INCLUDE });

    // Tell the requester how their payout request was decided.
    if (updated.employee.userId && (next === 'APPROVED' || next === 'REJECTED')) {
      const amount = (updated.amount / 100).toFixed(2);
      notificationService
        .create(
          updated.employee.userId,
          `Encashment request ${next.toLowerCase()}`,
          next === 'APPROVED'
            ? `Your request to encash ${Number(updated.days)} day(s) of ${updated.leaveType.name} was approved — ${amount} will be paid in the next payroll run.`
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
    if (existing.employeeId !== actingEmployeeId) throw new Error('You can only cancel your own request');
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

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.leaveEncashment.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.leaveEncashment.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }
}

export const leaveEncashmentService = new LeaveEncashmentService();
