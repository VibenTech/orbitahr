import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import type { PermissionScope } from '../utils/permissionScope';

/* ────────────────────────────────────────────────────────────────────
   LeaveBalance service — workspace-scoped, one row per
   (employee, leaveType, year). Rows are created lazily the first time
   a balance is touched (see leaveService.ensureBalance); this service
   additionally supports HR manually creating/adjusting a balance.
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

/** Row-visibility filter for a viewer's scope — shared by list() and idsInScope(). */
function scopeWhere(viewer: LeaveBalanceViewer): Prisma.LeaveBalanceWhereInput {
  if (viewer.scope === 'own') return { employeeId: viewer.employeeId ?? '__none__' };
  if (viewer.scope === 'team') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { managerId: viewer.employeeId ?? '__none__' }] } };
  }
  if (viewer.scope === 'department') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { departmentId: viewer.departmentId ?? '__none__' }] } };
  }
  return {};
}

/** A balance is a count of days — none of its components may go negative. */
function assertNonNegative(field: string, value: number): number {
  if (!Number.isFinite(value)) throw new Error(`${field} must be a number`);
  if (value < 0) throw new Error(`${field} cannot be negative`);
  return value;
}

export class LeaveBalanceService {
  async list(filters: LeaveBalanceListFilters, viewer: LeaveBalanceViewer, workspaceId: string, db: PrismaClient): Promise<LeaveBalanceRow[]> {
    const where: Prisma.LeaveBalanceWhereInput = { workspaceId, ...scopeWhere(viewer) };

    if (filters.employeeId) where.employeeId = filters.employeeId;
    if (filters.leaveTypeId) where.leaveTypeId = filters.leaveTypeId;
    where.year = filters.year ?? new Date().getFullYear();

    const rows = await db.leaveBalance.findMany({ where, include: BALANCE_INCLUDE, orderBy: [{ employee: { firstName: 'asc' } }] });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<LeaveBalanceRow | null> {
    const b = await db.leaveBalance.findFirst({ where: { id, workspaceId }, include: BALANCE_INCLUDE });
    return b ? toRow(b) : null;
  }

  async upsert(input: UpsertLeaveBalanceInput, workspaceId: string, db: PrismaClient): Promise<LeaveBalanceRow> {
    if (!input.employeeId) throw new Error('Employee is required');
    if (!input.leaveTypeId) throw new Error('Leave type is required');
    const year = input.year ?? new Date().getFullYear();
    const allocated = assertNonNegative('Allocated', Number(input.allocated ?? 0));
    const used = assertNonNegative('Used', Number(input.used ?? 0));
    const carryOver = assertNonNegative('Carryover', Number(input.carryOver ?? 0));
    if (used > allocated + carryOver) {
      throw new Error(`Used (${used}) cannot exceed allocated + carryover (${allocated + carryOver})`);
    }

    const balance = await db.leaveBalance.upsert({
      where: { employeeId_leaveTypeId_year: { employeeId: input.employeeId, leaveTypeId: input.leaveTypeId, year } },
      update: { allocated, used, carryOver, remaining: allocated + carryOver - used },
      create: { workspaceId, employeeId: input.employeeId, leaveTypeId: input.leaveTypeId, year, allocated, used, carryOver, remaining: allocated + carryOver - used },
      include: BALANCE_INCLUDE,
    });
    return toRow(balance);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<LeaveBalanceRow> {
    const existing = await db.leaveBalance.findFirst({ where: { id, workspaceId } });
    if (!existing) throw new Error('Leave balance not found');

    const allocated = assertNonNegative('Allocated', typeof patch.allocated === 'number' ? patch.allocated : Number(existing.allocated));
    const used = assertNonNegative('Used', typeof patch.used === 'number' ? patch.used : Number(existing.used));
    const carryOver = assertNonNegative('Carryover', typeof patch.carryOver === 'number' ? patch.carryOver : Number(existing.carryOver));
    if (used > allocated + carryOver) {
      throw new Error(`Used (${used}) cannot exceed allocated + carryover (${allocated + carryOver})`);
    }

    const balance = await db.leaveBalance.update({
      where: { id },
      data: { allocated, used, carryOver, remaining: allocated + carryOver - used },
      include: BALANCE_INCLUDE,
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
