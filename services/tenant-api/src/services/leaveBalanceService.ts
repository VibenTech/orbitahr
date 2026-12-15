import { REAL_STAFF } from '../utils/placeholderOwner';
import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { serializableTransaction } from '../utils/serializableTransaction';
import type { PermissionScope } from '../utils/permissionScope';
import { estimateAllocation, isBalanceTracked, resolveLeavePolicy } from './leaveRules';

/* ────────────────────────────────────────────────────────────────────
   LeaveBalance service — workspace-scoped, one row per
   (employee, leaveType, year). Rows are created lazily the first time
   a balance is touched (see leaveService.ensureBalance), so list() fills
   the gaps with the entitlement the policy grants today, without saving
   it. HR can also create/adjust a balance manually.
──────────────────────────────────────────────────────────────────── */

const BALANCE_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true, departmentId: true, managerId: true, department: { select: { name: true } } } },
  leaveType: { select: { id: true, name: true, color: true } },
} satisfies Prisma.LeaveBalanceInclude;

type LeaveBalanceWithRelations = Prisma.LeaveBalanceGetPayload<{ include: typeof BALANCE_INCLUDE }>;

export interface LeaveBalanceRow {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  leaveTypeId: string;
  leaveTypeName: string;
  color: string;
  year: number;
  allocated: number;
  used: number;
  carryOver: number;
  remaining: number;
  createdAt: string;
  updatedAt: string;
}

function toRow(b: LeaveBalanceWithRelations): LeaveBalanceRow {
  return {
    id: b.id,
    employeeId: b.employeeId,
    employeeName: `${b.employee.firstName} ${b.employee.lastName}`.trim(),
    department: b.employee.department?.name ?? 'Unassigned',
    leaveTypeId: b.leaveTypeId,
    leaveTypeName: b.leaveType.name,
    color: b.leaveType.color,
    year: b.year,
    allocated: Number(b.allocated),
    used: Number(b.used),
    carryOver: Number(b.carryOver),
    remaining: Number(b.remaining),
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
  };
}

export interface LeaveBalanceListFilters {
  employeeId?: string;
  leaveTypeId?: string;
  year?: number;
}

export interface LeaveBalanceViewer {
  employeeId: string | null;
  departmentId: string | null;
  scope: PermissionScope;
}

export interface UpsertLeaveBalanceInput {
  employeeId: string;
  leaveTypeId: string;
  year?: number;
  allocated?: number;
  used?: number;
  carryOver?: number;
}

/** The employees a viewer's scope covers. */
function employeeScopeWhere(viewer: LeaveBalanceViewer): Prisma.EmployeeWhereInput {
  const self = { id: viewer.employeeId ?? '__none__' };
  if (viewer.scope === 'own') return self;
  if (viewer.scope === 'team') return { OR: [self, { managerId: viewer.employeeId ?? '__none__' }] };
  if (viewer.scope === 'department') return { OR: [self, { departmentId: viewer.departmentId ?? '__none__' }] };
  return {};
}

/** Row-visibility filter for a viewer's scope — shared by list() and idsInScope(). */
function scopeWhere(viewer: LeaveBalanceViewer): Prisma.LeaveBalanceWhereInput {
  return viewer.scope === 'all' ? {} : { employee: employeeScopeWhere(viewer) };
}

/** A balance is a count of days — none of its components may go negative. */
function assertNonNegative(field: string, value: number): number {
  if (!Number.isFinite(value)) throw new Error(`${field} must be a number`);
  if (value < 0) throw new Error(`${field} cannot be negative`);
  return value;
}

/** Ledger-driven consumption can only be changed by approving/reversing leave. */
async function assertUsedEditable(tx: Prisma.TransactionClient, workspaceId: string, employeeId: string, leaveTypeId: string, year: number, used: number, previousUsed: number): Promise<void> {
  if (used === previousUsed) return;
  const ledger = await tx.leaveLedgerEntry.findFirst({ where: { workspaceId, employeeId, leaveTypeId, year }, select: { id: true } });
  if (ledger) throw new Error('Used leave cannot be edited while ledger entries exist; approve or reverse the related leave request');
}

export class LeaveBalanceService {
  async list(filters: LeaveBalanceListFilters, viewer: LeaveBalanceViewer, workspaceId: string, db: PrismaClient): Promise<LeaveBalanceRow[]> {
    const where: Prisma.LeaveBalanceWhereInput = { workspaceId, ...scopeWhere(viewer) };

    if (filters.employeeId) where.employeeId = filters.employeeId;
    if (filters.leaveTypeId) where.leaveTypeId = filters.leaveTypeId;
    where.year = filters.year ?? new Date().getFullYear();

    const rows = await db.leaveBalance.findMany({ where, include: BALANCE_INCLUDE, orderBy: [{ employee: { firstName: 'asc' } }] });
    return [...rows.map(toRow), ...(await this.untouchedBalances(rows, filters, viewer, where.year as number, workspaceId, db))]
      .sort((a, b) => a.employeeName.localeCompare(b.employeeName));
  }

  /**
   * Entitlements nobody has drawn on yet: without these an employee sees "no
   * balance" until their first approval. Only for the current year, where the
   * policy in force is the one that will apply.
   */
  private async untouchedBalances(
    saved: LeaveBalanceWithRelations[],
    filters: LeaveBalanceListFilters,
    viewer: LeaveBalanceViewer,
    year: number,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<LeaveBalanceRow[]> {
    if (year !== new Date().getFullYear()) return [];
    const types = await db.leaveType.findMany({
      where: { isActive: true, deletedAt: null, ...(filters.leaveTypeId ? { id: filters.leaveTypeId } : {}) },
      select: { id: true, name: true, color: true },
    });
    const granted = (
      await Promise.all(types.map(async (type) => ({ type, policy: await resolveLeavePolicy(type.id, workspaceId, db) })))
    ).filter(({ policy }) => isBalanceTracked(policy));
    if (granted.length === 0) return [];

    const employees = await db.employee.findMany({
      where: {
        workspaceId,
        deletedAt: null,
        status: { not: 'TERMINATED' },
        AND: [employeeScopeWhere(viewer), filters.employeeId ? { id: filters.employeeId } : REAL_STAFF],
      },
      select: { id: true, firstName: true, lastName: true, department: { select: { name: true } } },
    });
    const known = new Set(saved.map((b) => `${b.employeeId}:${b.leaveTypeId}`));
    const now = new Date().toISOString();
    return employees.flatMap((e) =>
      granted
        .filter(({ type }) => !known.has(`${e.id}:${type.id}`))
        .map(({ type, policy }) => {
          const allocated = estimateAllocation(policy, year);
          return {
            id: `entitlement:${e.id}:${type.id}`,
            employeeId: e.id,
            employeeName: `${e.firstName} ${e.lastName}`.trim(),
            department: e.department?.name ?? 'Unassigned',
            leaveTypeId: type.id,
            leaveTypeName: type.name,
            color: type.color,
            year,
            allocated,
            used: 0,
            carryOver: 0,
            remaining: allocated,
            createdAt: now,
            updatedAt: now,
          };
        }),
    );
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<LeaveBalanceRow | null> {
    const b = await db.leaveBalance.findFirst({ where: { id, workspaceId }, include: BALANCE_INCLUDE });
    return b ? toRow(b) : null;
  }

  async upsert(input: UpsertLeaveBalanceInput, workspaceId: string, db: PrismaClient): Promise<LeaveBalanceRow> {
    if (!input.employeeId) throw new Error('Employee is required');
    if (!input.leaveTypeId) throw new Error('Leave type is required');
    const year = input.year ?? new Date().getFullYear();
    const balance = await serializableTransaction(db, async (tx) => {
      const existing = await tx.leaveBalance.findFirst({
        where: { workspaceId, employeeId: input.employeeId, leaveTypeId: input.leaveTypeId, year },
      });
      const allocated = assertNonNegative('Allocated', Number(input.allocated ?? existing?.allocated ?? 0));
      const used = assertNonNegative('Used', Number(input.used ?? existing?.used ?? 0));
      const carryOver = assertNonNegative('Carryover', Number(input.carryOver ?? existing?.carryOver ?? 0));
      await assertUsedEditable(tx, workspaceId, input.employeeId, input.leaveTypeId, year, used, Number(existing?.used ?? 0));
      if (used > allocated + carryOver) throw new Error(`Used (${used}) cannot exceed allocated + carryover (${allocated + carryOver})`);
      return tx.leaveBalance.upsert({
        where: { employeeId_leaveTypeId_year: { employeeId: input.employeeId, leaveTypeId: input.leaveTypeId, year } },
        update: { allocated, used, carryOver, remaining: allocated + carryOver - used },
        create: { workspaceId, employeeId: input.employeeId, leaveTypeId: input.leaveTypeId, year, allocated, used, carryOver, remaining: allocated + carryOver - used },
        include: BALANCE_INCLUDE,
      });
    });
    return toRow(balance);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<LeaveBalanceRow> {
    const balance = await serializableTransaction(db, async (tx) => {
      const existing = await tx.leaveBalance.findFirst({ where: { id, workspaceId } });
      if (!existing) throw new Error('Leave balance not found');

      const allocated = assertNonNegative('Allocated', typeof patch.allocated === 'number' ? patch.allocated : Number(existing.allocated));
      const used = assertNonNegative('Used', typeof patch.used === 'number' ? patch.used : Number(existing.used));
      const carryOver = assertNonNegative('Carryover', typeof patch.carryOver === 'number' ? patch.carryOver : Number(existing.carryOver));
      await assertUsedEditable(tx, workspaceId, existing.employeeId, existing.leaveTypeId, existing.year, used, Number(existing.used));
      if (used > allocated + carryOver) {
        throw new Error(`Used (${used}) cannot exceed allocated + carryover (${allocated + carryOver})`);
      }

      return tx.leaveBalance.update({
        where: { id },
        data: { allocated, used, carryOver, remaining: allocated + carryOver - used },
        include: BALANCE_INCLUDE,
      });
    });
    return toRow(balance);
  }

  async remove(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.leaveBalance.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Leave balance not found');
    await db.leaveBalance.delete({ where: { id } });
  }

  /** Rows the viewer's scope actually permits them to write to — the guard for bulk actions. */
  async idsInScope(ids: string[], viewer: LeaveBalanceViewer, workspaceId: string, db: PrismaClient): Promise<string[]> {
    const rows = await db.leaveBalance.findMany({
      where: { id: { in: ids }, workspaceId, ...scopeWhere(viewer) },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') return 0;
    const res = await db.leaveBalance.deleteMany({ where: { id: { in: ids }, workspaceId } });
    return res.count;
  }
}

export const leaveBalanceService = new LeaveBalanceService();
