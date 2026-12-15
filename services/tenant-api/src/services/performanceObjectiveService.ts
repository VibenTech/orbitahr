import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   OKR service — Objectives own a list of Key Results. Progress and
   confidence are derived from key-result completion, not stored inputs.
──────────────────────────────────────────────────────────────────── */

const OBJECTIVE_INCLUDE = {
  owner: { select: { id: true, firstName: true, lastName: true, department: { select: { id: true, name: true } } } },
  cycle: { select: { id: true, name: true } },
  keyResults: true,
} satisfies Prisma.PerformanceObjectiveInclude;

type ObjectiveWithRelations = Prisma.PerformanceObjectiveGetPayload<{ include: typeof OBJECTIVE_INCLUDE }>;

export interface KeyResultRow {
  id: string;
  title: string;
  targetValue: number;
  currentValue: number;
  unit: string | null;
  progress: number;
}

export interface PerformanceObjectiveRow {
  id: string;
  ownerId: string;
  ownerName: string;
  team: string;
  cycleId: string | null;
  cycleName: string | null;
  title: string;
  confidence: string;
  status: string;
  progress: number;
  keyResults: KeyResultRow[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function krProgress(kr: { targetValue: Prisma.Decimal; currentValue: Prisma.Decimal }): number {
  const target = Number(kr.targetValue);
  const current = Number(kr.currentValue);
  if (target === 0) return current > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}

function toRow(o: ObjectiveWithRelations): PerformanceObjectiveRow {
  const keyResults = o.keyResults.map((kr) => ({
    id: kr.id,
    title: kr.title,
    targetValue: Number(kr.targetValue),
    currentValue: Number(kr.currentValue),
    unit: kr.unit,
    progress: krProgress(kr),
  }));
  const progress = keyResults.length ? Math.round(keyResults.reduce((s, k) => s + k.progress, 0) / keyResults.length) : 0;
  return {
    id: o.id,
    ownerId: o.ownerId,
    ownerName: `${o.owner.firstName} ${o.owner.lastName}`.trim(),
    team: o.owner.department.name,
    cycleId: o.cycleId,
    cycleName: o.cycle?.name ?? null,
    title: o.title,
    confidence: o.confidence,
    status: o.status,
    progress,
    keyResults,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    deletedAt: o.deletedAt?.toISOString() ?? null,
  };
}

export interface KeyResultInput {
  id?: string;
  title: string;
  targetValue: number;
  currentValue?: number;
  unit?: string;
}

export interface CreateObjectiveInput {
  ownerId: string;
  cycleId?: string;
  title: string;
  confidence?: string;
  status?: string;
  keyResults?: KeyResultInput[];
}

/** Progress is current ÷ target, so a target of zero or less has no meaning. */
function assertKeyResults(keyResults: KeyResultInput[]): void {
  for (const kr of keyResults) {
    if (!kr.title?.trim()) continue;
    if (!(Number(kr.targetValue) > 0)) throw new Error(`Enter a target above 0 for "${kr.title.trim()}"`);
    if (kr.currentValue !== undefined && !(Number(kr.currentValue) >= 0)) throw new Error(`Enter a current value of 0 or more for "${kr.title.trim()}"`);
  }
}

export class PerformanceObjectiveService {
  async list(filters: { cycleId?: string; ownerId?: string }, workspaceId: string, db: PrismaClient): Promise<PerformanceObjectiveRow[]> {
    const where: Prisma.PerformanceObjectiveWhereInput = { workspaceId, deletedAt: null };
    if (filters.cycleId) where.cycleId = filters.cycleId;
    if (filters.ownerId) where.ownerId = filters.ownerId;
    const rows = await db.performanceObjective.findMany({ where, include: OBJECTIVE_INCLUDE, orderBy: { createdAt: 'desc' } });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<PerformanceObjectiveRow | null> {
    const o = await db.performanceObjective.findFirst({ where: { id, workspaceId, deletedAt: null }, include: OBJECTIVE_INCLUDE });
    return o ? toRow(o) : null;
  }

  async create(input: CreateObjectiveInput, workspaceId: string, db: PrismaClient): Promise<PerformanceObjectiveRow> {
    if (!input.ownerId) throw new Error('Owner is required');
    if (!input.title?.trim()) throw new Error('Objective title is required');
    assertKeyResults(input.keyResults ?? []);

    const owner = await db.employee.findFirst({ where: { id: input.ownerId, workspaceId, deletedAt: null }, select: { id: true } });
    if (!owner) throw new Error('Owner not found');
    if (input.cycleId) {
      const cycle = await db.performanceCycle.findFirst({ where: { id: input.cycleId, workspaceId, deletedAt: null }, select: { id: true } });
      if (!cycle) throw new Error('Cycle not found');
    }

    const row = await db.performanceObjective.create({
      data: {
        workspaceId,
        ownerId: input.ownerId,
        cycleId: input.cycleId ?? null,
        title: input.title.trim(),
        confidence: (input.confidence ?? 'MEDIUM') as Prisma.PerformanceObjectiveCreateInput['confidence'],
        status: (input.status ?? 'ON_TRACK') as Prisma.PerformanceObjectiveCreateInput['status'],
        keyResults: {
          create: (input.keyResults ?? [])
            .filter((kr) => kr.title?.trim())
            .map((kr) => ({
              title: kr.title.trim(),
              targetValue: kr.targetValue,
              currentValue: kr.currentValue ?? 0,
              unit: kr.unit,
            })),
        },
      },
      include: OBJECTIVE_INCLUDE,
    });
    return toRow(row);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<PerformanceObjectiveRow> {
    const existing = await db.performanceObjective.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Objective not found');

    const data: Prisma.PerformanceObjectiveUpdateInput = {};
    if (typeof patch.title === 'string' && patch.title.trim()) data.title = patch.title.trim();
    if (patch.confidence !== undefined) data.confidence = patch.confidence as Prisma.PerformanceObjectiveUpdateInput['confidence'];
    if (patch.status !== undefined) data.status = patch.status as Prisma.PerformanceObjectiveUpdateInput['status'];
    if (patch.cycleId !== undefined) data.cycle = patch.cycleId ? { connect: { id: patch.cycleId as string } } : { disconnect: true };
    if (patch.ownerId !== undefined && patch.ownerId) data.owner = { connect: { id: patch.ownerId as string } };
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch) data.deletedAt = patch.archivedAt ? new Date(patch.archivedAt as string) : null;

    if (Array.isArray(patch.keyResults)) {
      const keyResults = patch.keyResults as KeyResultInput[];
      assertKeyResults(keyResults);
      await db.performanceKeyResult.deleteMany({ where: { objectiveId: id, id: { notIn: keyResults.filter((k) => k.id).map((k) => k.id as string) } } });
      for (const kr of keyResults) {
        if (!kr.title?.trim()) continue;
        if (kr.id) {
          // Scoped to this objective so an id from another one changes nothing.
          await db.performanceKeyResult.updateMany({
            where: { id: kr.id, objectiveId: id },
            data: { title: kr.title.trim(), targetValue: kr.targetValue, currentValue: kr.currentValue ?? 0, unit: kr.unit },
          });
        } else {
          await db.performanceKeyResult.create({
            data: { objectiveId: id, title: kr.title.trim(), targetValue: kr.targetValue, currentValue: kr.currentValue ?? 0, unit: kr.unit },
          });
        }
      }
    }

    const row = await db.performanceObjective.update({ where: { id }, data, include: OBJECTIVE_INCLUDE });
    return toRow(row);
  }

  /**
   * Progress check-in: current values of existing key results, plus status and
   * confidence. Nothing else changes — titles, targets and owner stay as set.
   */
  async updateProgress(
    id: string,
    input: { keyResults?: Array<{ id?: unknown; currentValue?: unknown }>; status?: unknown; confidence?: unknown },
    workspaceId: string,
    db: PrismaClient,
  ): Promise<PerformanceObjectiveRow> {
    const existing = await db.performanceObjective.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Objective not found');

    const STATUSES = ['ON_TRACK', 'AT_RISK', 'OFF_TRACK', 'COMPLETED'];
    const CONFIDENCE = ['LOW', 'MEDIUM', 'HIGH'];
    const data: Prisma.PerformanceObjectiveUpdateInput = {};
    if (input.status !== undefined) {
      if (!STATUSES.includes(String(input.status))) throw new Error('Status must be on track, at risk, off track or completed');
      data.status = input.status as Prisma.PerformanceObjectiveUpdateInput['status'];
    }
    if (input.confidence !== undefined) {
      if (!CONFIDENCE.includes(String(input.confidence))) throw new Error('Confidence must be low, medium or high');
      data.confidence = input.confidence as Prisma.PerformanceObjectiveUpdateInput['confidence'];
    }

    const updates: Prisma.PrismaPromise<unknown>[] = [];
    for (const kr of Array.isArray(input.keyResults) ? input.keyResults : []) {
      if (typeof kr?.id !== 'string') continue;
      const value = Number(kr.currentValue);
      if (!Number.isFinite(value) || value < 0) throw new Error('Progress must be a number of 0 or more');
      // Scoped to this objective so an id from someone else's objective does nothing.
      updates.push(db.performanceKeyResult.updateMany({ where: { id: kr.id, objectiveId: id }, data: { currentValue: value } }));
    }
    await db.$transaction([...updates, db.performanceObjective.update({ where: { id }, data })]);

    const row = await db.performanceObjective.findFirst({ where: { id }, include: OBJECTIVE_INCLUDE });
    return toRow(row!);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.performanceObjective.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Objective not found');
    await db.performanceObjective.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.performanceObjective.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.performanceObjective.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  async duplicate(id: string, workspaceId: string, db: PrismaClient): Promise<PerformanceObjectiveRow> {
    const src = await db.performanceObjective.findFirst({ where: { id, workspaceId, deletedAt: null }, include: { keyResults: true } });
    if (!src) throw new Error('Objective not found');
    const row = await db.performanceObjective.create({
      data: {
        workspaceId,
        ownerId: src.ownerId,
        cycleId: src.cycleId,
        title: `${src.title} (copy)`,
        confidence: src.confidence,
        status: 'ON_TRACK',
        keyResults: {
          create: src.keyResults.map((kr) => ({ title: kr.title, targetValue: kr.targetValue, currentValue: 0, unit: kr.unit })),
        },
      },
      include: OBJECTIVE_INCLUDE,
    });
    return toRow(row);
  }
}

export const performanceObjectiveService = new PerformanceObjectiveService();
