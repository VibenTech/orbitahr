import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Roster service — a named group of employees applied to a set of
   Schedules in one action. "Apply" bulk-creates ScheduleAssignment rows;
   coverage is computed live from ScheduleAssignment, never stored.
──────────────────────────────────────────────────────────────────── */

export interface RosterRow {
  id: string;
  name: string;
  departmentId: string | null;
  departmentName: string | null;
  employeeIds: string[];
  scheduleIds: string[];
  employeeCount: number;
  shiftCount: number;
  coveragePct: number;
  isActive: boolean;
  lastAppliedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

type RosterWithDept = Prisma.RosterGetPayload<{ include: { department: { select: { name: true } } } }>;

/** Matches the UTC-midnight convention scheduleAssignment.startDate/endDate are stored with. */
function startOfUtcDay(input: Date | string): Date {
  const d = new Date(input);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

async function toRow(r: RosterWithDept, workspaceId: string, db: PrismaClient): Promise<RosterRow> {
  let coveragePct = 100;
  if (r.employeeIds.length > 0 && r.scheduleIds.length > 0) {
    const today = startOfUtcDay(new Date());
    const covered = await db.scheduleAssignment.findMany({
      where: {
        scheduleId: { in: r.scheduleIds },
        employeeId: { in: r.employeeIds },
        startDate: { lte: today },
        OR: [{ endDate: null }, { endDate: { gte: today } }],
      },
      select: { employeeId: true },
      distinct: ['employeeId'],
    });
    coveragePct = Math.round((covered.length / r.employeeIds.length) * 100);
  } else if (r.employeeIds.length === 0) {
    coveragePct = 0;
  }

  return {
    id: r.id,
    name: r.name,
    departmentId: r.departmentId,
    departmentName: r.department?.name ?? null,
    employeeIds: r.employeeIds,
    scheduleIds: r.scheduleIds,
    employeeCount: r.employeeIds.length,
    shiftCount: r.scheduleIds.length,
    coveragePct,
    isActive: r.isActive,
    lastAppliedAt: r.lastAppliedAt?.toISOString() ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    deletedAt: r.deletedAt?.toISOString() ?? null,
  };
}

export interface RosterListFilters {
  search?: string;
}

export interface CreateRosterInput {
  name: string;
  departmentId?: string | null;
  employeeIds?: string[];
  scheduleIds?: string[];
  isActive?: boolean;
}

export interface ApplyRosterResult {
  createdCount: number;
  skippedCount: number;
}

const ROSTER_INCLUDE = { department: { select: { name: true } } } satisfies Prisma.RosterInclude;

export class RosterService {
  /** Only IDs that actually exist (and aren't soft-deleted) in this workspace are kept. */
  private async resolveEmployeeIds(workspaceId: string, ids: string[] | undefined, db: PrismaClient): Promise<string[]> {
    if (!ids || ids.length === 0) return [];
    const found = await db.employee.findMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, select: { id: true } });
    return found.map((e) => e.id);
  }

  private async resolveScheduleIds(workspaceId: string, ids: string[] | undefined, db: PrismaClient): Promise<string[]> {
    if (!ids || ids.length === 0) return [];
    const found = await db.schedule.findMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, select: { id: true } });
    return found.map((s) => s.id);
  }

  async list(filters: RosterListFilters, workspaceId: string, db: PrismaClient): Promise<RosterRow[]> {
    const where: Prisma.RosterWhereInput = { workspaceId, deletedAt: null };
    if (filters.search?.trim()) where.name = { contains: filters.search.trim(), mode: 'insensitive' };
    const rows = await db.roster.findMany({ where, include: ROSTER_INCLUDE, orderBy: { createdAt: 'desc' } });
    return Promise.all(rows.map((r) => toRow(r, workspaceId, db)));
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<RosterRow | null> {
    const r = await db.roster.findFirst({ where: { id, workspaceId, deletedAt: null }, include: ROSTER_INCLUDE });
    return r ? toRow(r, workspaceId, db) : null;
  }

  async create(input: CreateRosterInput, workspaceId: string, db: PrismaClient): Promise<RosterRow> {
    if (!input.name?.trim()) throw new Error('Roster name is required');
    const existing = await db.roster.findFirst({
      where: { workspaceId, name: { equals: input.name.trim(), mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (existing) throw new Error('A roster with this name already exists');

    const [employeeIds, scheduleIds] = await Promise.all([
      this.resolveEmployeeIds(workspaceId, input.employeeIds, db),
      this.resolveScheduleIds(workspaceId, input.scheduleIds, db),
    ]);

    let departmentId: string | null = null;
    if (input.departmentId) {
      const dept = await db.department.findFirst({ where: { id: input.departmentId, workspaceId, deletedAt: null }, select: { id: true } });
      departmentId = dept?.id ?? null;
    }

    const roster = await db.roster.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        departmentId,
        employeeIds,
        scheduleIds,
        isActive: input.isActive ?? true,
      },
      include: ROSTER_INCLUDE,
    });
    return toRow(roster, workspaceId, db);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<RosterRow> {
    const existing = await db.roster.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Roster not found');

    const data: Prisma.RosterUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) {
      const nameConflict = await db.roster.findFirst({
        where: { workspaceId, name: { equals: patch.name.trim(), mode: 'insensitive' }, deletedAt: null, id: { not: id } },
        select: { id: true },
      });
      if (nameConflict) throw new Error('A roster with this name already exists');
      data.name = patch.name.trim();
    }
    if (patch.departmentId !== undefined) {
      if (patch.departmentId) {
        const dept = await db.department.findFirst({ where: { id: patch.departmentId as string, workspaceId, deletedAt: null }, select: { id: true } });
        data.department = dept ? { connect: { id: dept.id } } : { disconnect: true };
      } else {
        data.department = { disconnect: true };
      }
    }
    if (Array.isArray(patch.employeeIds)) data.employeeIds = await this.resolveEmployeeIds(workspaceId, patch.employeeIds as string[], db);
    if (Array.isArray(patch.scheduleIds)) data.scheduleIds = await this.resolveScheduleIds(workspaceId, patch.scheduleIds as string[], db);
    if (typeof patch.isActive === 'boolean') data.isActive = patch.isActive;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const roster = await db.roster.update({ where: { id }, data, include: ROSTER_INCLUDE });
    return toRow(roster, workspaceId, db);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.roster.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Roster not found');
    await db.roster.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.roster.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.roster.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  /** Bulk-creates a ScheduleAssignment for every employee × shift pair in the roster, skipping ones that already exist for the given start date. */
  async apply(id: string, workspaceId: string, db: PrismaClient, startDate?: string): Promise<ApplyRosterResult> {
    const roster = await db.roster.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!roster) throw new Error('Roster not found');
    if (roster.employeeIds.length === 0) throw new Error('This roster has no employees to apply');
    if (roster.scheduleIds.length === 0) throw new Error('This roster has no shifts to apply');

    const startOfDay = startOfUtcDay(startDate ?? new Date());

    const shifts = await db.schedule.findMany({ where: { id: { in: roster.scheduleIds }, workspaceId, deletedAt: null }, select: { id: true } });
    if (shifts.length === 0) throw new Error('Every shift on this roster has been archived');
    const people = await db.employee.findMany({
      where: { id: { in: roster.employeeIds }, workspaceId, deletedAt: null, status: { not: 'TERMINATED' } },
      select: { id: true },
    });

    // Someone already on the shift that day keeps the assignment they have.
    const current = await db.scheduleAssignment.findMany({
      where: {
        scheduleId: { in: shifts.map((s) => s.id) },
        employeeId: { in: people.map((p) => p.id) },
        startDate: { lte: startOfDay },
        OR: [{ endDate: null }, { endDate: { gte: startOfDay } }],
      },
      select: { employeeId: true, scheduleId: true },
    });
    const assigned = new Set(current.map((a) => `${a.employeeId}:${a.scheduleId}`));
    const pairs = people.flatMap((p) => shifts.map((s) => ({ employeeId: p.id, scheduleId: s.id, startDate: startOfDay })));
    const rows = pairs.filter((row) => !assigned.has(`${row.employeeId}:${row.scheduleId}`));

    const result = await db.scheduleAssignment.createMany({ data: rows, skipDuplicates: true });
    await db.roster.update({ where: { id }, data: { lastAppliedAt: new Date() } });

    return { createdCount: result.count, skippedCount: pairs.length - result.count };
  }
}

export const rosterService = new RosterService();
