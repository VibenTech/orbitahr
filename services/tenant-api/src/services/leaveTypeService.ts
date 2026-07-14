import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   LeaveType service — tenant-global master data (not workspace-scoped).
   Behavioural rules (accrual, carryover, eligibility) live on LeavePolicy.
──────────────────────────────────────────────────────────────────── */

export interface LeaveTypePolicySummary {
  name: string;
  accrualBasis: string;
  accrualRate: number | null;
  carryOverLimit: number | null;
  waitingPeriodMonths: number;
  requiresApproval: boolean;
  paidPercent: number;
}

export interface LeaveTypeRow {
  id: string;
  code: string;
  name: string;
  isPaid: boolean;
  isEncashable: boolean;
  color: string;
  icon: string | null;
  isActive: boolean;
  sortOrder: number;
  /** Active policy for this type (workspace-specific, else tenant default) — null if none configured. */
  policy: LeaveTypePolicySummary | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(
  t: {
    id: string; code: string; name: string; isPaid: boolean; isEncashable: boolean; color: string; icon: string | null;
    isActive: boolean; sortOrder: number; createdAt: Date; updatedAt: Date; deletedAt: Date | null;
  },
  policy: LeaveTypePolicySummary | null = null,
): LeaveTypeRow {
  return {
    id: t.id,
    code: t.code,
    name: t.name,
    isPaid: t.isPaid,
    isEncashable: t.isEncashable,
    color: t.color,
    icon: t.icon,
    isActive: t.isActive,
    sortOrder: t.sortOrder,
    policy,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    deletedAt: t.deletedAt?.toISOString() ?? null,
  };
}

export interface CreateLeaveTypeInput {
  code: string;
  name: string;
  isPaid?: boolean;
  isEncashable?: boolean;
  color?: string;
  icon?: string;
  sortOrder?: number;
}

export class LeaveTypeService {
  async list(workspaceId: string, db: PrismaClient): Promise<LeaveTypeRow[]> {
    const rows = await db.leaveType.findMany({ where: { deletedAt: null }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
    if (rows.length === 0) return [];

    const policies = await db.leavePolicy.findMany({
      where: { leaveTypeId: { in: rows.map((r) => r.id) }, isActive: true, deletedAt: null, OR: [{ workspaceId }, { workspaceId: null }] },
    });
    const byType = new Map<string, typeof policies>();
    for (const p of policies) {
      const list = byType.get(p.leaveTypeId) ?? [];
      list.push(p);
      byType.set(p.leaveTypeId, list);
    }

    return rows.map((t) => {
      const candidates = byType.get(t.id) ?? [];
      const chosen = candidates.find((p) => p.workspaceId === workspaceId) ?? candidates.find((p) => p.workspaceId === null);
      const policy: LeaveTypePolicySummary | null = chosen
        ? {
            name: chosen.name,
            accrualBasis: chosen.accrualBasis,
            accrualRate: chosen.accrualRate ? Number(chosen.accrualRate) : null,
            carryOverLimit: chosen.carryOverLimit ? Number(chosen.carryOverLimit) : null,
            waitingPeriodMonths: chosen.waitingPeriodMonths,
            requiresApproval: chosen.requiresApproval,
            paidPercent: Number(chosen.paidPercent),
          }
        : null;
      return toRow(t, policy);
    });
  }

  async getById(id: string, db: PrismaClient): Promise<LeaveTypeRow | null> {
    const t = await db.leaveType.findFirst({ where: { id, deletedAt: null } });
    return t ? toRow(t) : null;
  }

  async create(input: CreateLeaveTypeInput, db: PrismaClient): Promise<LeaveTypeRow> {
    if (!input.code?.trim()) throw new Error('Leave type code is required');
    if (!input.name?.trim()) throw new Error('Leave type name is required');
    const existing = await db.leaveType.findUnique({ where: { code: input.code.trim().toLowerCase() } });
    if (existing) throw new Error('A leave type with this code already exists');

    const t = await db.leaveType.create({
      data: {
        code: input.code.trim().toLowerCase(),
        name: input.name.trim(),
        isPaid: input.isPaid ?? true,
        isEncashable: input.isEncashable ?? false,
        color: input.color ?? 'blue',
        icon: input.icon,
        sortOrder: input.sortOrder ?? 0,
      },
    });
    return toRow(t);
  }

  async update(id: string, patch: Record<string, unknown>, db: PrismaClient): Promise<LeaveTypeRow> {
    const existing = await db.leaveType.findFirst({ where: { id }, select: { id: true } });
    if (!existing) throw new Error('Leave type not found');

    const data: Prisma.LeaveTypeUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (typeof patch.isPaid === 'boolean') data.isPaid = patch.isPaid;
    if (typeof patch.isEncashable === 'boolean') data.isEncashable = patch.isEncashable;
    if (typeof patch.color === 'string') data.color = patch.color;
    if (patch.icon !== undefined) data.icon = patch.icon as string | null;
    if (typeof patch.isActive === 'boolean') data.isActive = patch.isActive;
    if (typeof patch.sortOrder === 'number') data.sortOrder = patch.sortOrder;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const t = await db.leaveType.update({ where: { id }, data });
    return toRow(t);
  }

  async softDelete(id: string, db: PrismaClient): Promise<void> {
    const existing = await db.leaveType.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, _count: { select: { leaveRequests: true } } },
    });
    if (!existing) throw new Error('Leave type not found');
    if (existing._count.leaveRequests > 0) {
      await db.leaveType.update({ where: { id }, data: { isActive: false } });
      return;
    }
    await db.leaveType.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.leaveType.updateMany({ where: { id: { in: ids } }, data: { deletedAt: null, isActive: true } });
      return res.count;
    }
    const res = await db.leaveType.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { isActive: false } });
    return res.count;
  }
}

export const leaveTypeService = new LeaveTypeService();
