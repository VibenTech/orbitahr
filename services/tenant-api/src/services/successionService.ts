import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Succession planning — key roles (SuccessionPlan) each with zero or
   more successor candidates (SuccessionCandidate), bucketed into
   readiness lanes. `readiness`/`successor` on the flat row are derived
   from the best (soonest) candidate; Pipelines/Risk/Bench are read-only
   aggregate views built on top of the same tables (+ PerformanceCalibrationEntry
   for the 9-box, so bench ratings stay sourced from Performance → Calibration).
──────────────────────────────────────────────────────────────────── */

const PLAN_INCLUDE = {
  holder: { select: { firstName: true, lastName: true, startDate: true } },
  department: { select: { id: true, name: true } },
  candidates: {
    include: { employee: { select: { id: true, firstName: true, lastName: true } } },
  },
} satisfies Prisma.SuccessionPlanInclude;

type PlanWithRelations = Prisma.SuccessionPlanGetPayload<{ include: typeof PLAN_INCLUDE }>;

const READINESS_LABEL: Record<string, string> = {
  READY_NOW: 'Ready Now',
  ONE_TO_TWO_YEARS: 'Ready 1-2 years',
  THREE_TO_FIVE_YEARS: 'Ready 3-5 years',
  NO_SUCCESSOR: 'No successor',
};

function laneRank(lane: string): number {
  if (lane === 'READY_NOW') return 0;
  if (lane === 'ONE_TO_TWO_YEARS') return 1;
  if (lane === 'THREE_TO_FIVE_YEARS') return 2;
  return 3;
}

function bestCandidate(candidates: PlanWithRelations['candidates']) {
  if (candidates.length === 0) return null;
  return [...candidates].sort(
    (a, b) => laneRank(a.lane) - laneRank(b.lane) || b.readinessPct - a.readinessPct,
  )[0];
}

function fullName(p: { firstName: string; lastName: string } | null | undefined): string {
  return p ? `${p.firstName} ${p.lastName}`.trim() : '—';
}

export interface SuccessionPlanRow {
  id: string;
  code: string;
  role: string;
  department: string;
  departmentId: string | null;
  holder: string;
  holderEmployeeId: string | null;
  successor: string;
  readiness: string;
  risk: string;
  riskLevel: string;
  riskScore: number | null;
  riskReason: string | null;
  mitigationSteps: string[];
  lastReviewed: string;
  candidateCount: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(p: PlanWithRelations): SuccessionPlanRow {
  const best = bestCandidate(p.candidates);
  const readinessKey = best ? best.lane : 'NO_SUCCESSOR';
  return {
    id: p.id,
    code: p.code,
    role: p.role,
    department: p.department?.name ?? '—',
    departmentId: p.departmentId,
    holder: fullName(p.holder),
    holderEmployeeId: p.holderEmployeeId,
    successor: best ? fullName(best.employee) : '—',
    readiness: READINESS_LABEL[readinessKey] ?? readinessKey,
    risk: p.riskLevel.toLowerCase(),
    riskLevel: p.riskLevel,
    riskScore: p.riskScore,
    riskReason: p.riskReason,
    mitigationSteps: p.mitigationSteps,
    lastReviewed: (p.lastReviewedAt ?? p.updatedAt).toISOString(),
    candidateCount: p.candidates.length,
    notes: p.notes,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    deletedAt: p.deletedAt?.toISOString() ?? null,
  };
}

function computeTenure(startDate: Date): string {
  const now = new Date();
  let months = (now.getFullYear() - startDate.getFullYear()) * 12 + (now.getMonth() - startDate.getMonth());
  if (now.getDate() < startDate.getDate()) months -= 1;
  months = Math.max(0, months);
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  return `${years}y ${remMonths}m`;
}

export interface PipelinePerson {
  name: string;
  employeeId: string;
  readinessPct: number;
}

export interface PipelineLane {
  lane: string;
  people: PipelinePerson[];
}

export interface PipelineRow {
  roleId: string;
  role: string;
  department: string;
  holder: { name: string; tenure: string };
  lanes: PipelineLane[];
}

const PIPELINE_LANES: { key: string; label: string }[] = [
  { key: 'READY_NOW', label: 'Ready Now' },
  { key: 'ONE_TO_TWO_YEARS', label: 'Ready 1–2y' },
  { key: 'THREE_TO_FIVE_YEARS', label: 'Ready 3–5y' },
];

export interface RiskRow {
  roleId: string;
  role: string;
  department: string;
  holder: string;
  riskScore: number;
  riskLevel: string;
  reason: string;
  mitigation: string[];
}

const RISK_SCORE_FALLBACK: Record<string, number> = { HIGH: 75, MEDIUM: 45, LOW: 15 };

export interface BenchEmployee {
  name: string;
  dept: string;
}

export interface BenchCellRow {
  performance: 'Low' | 'Core' | 'High';
  potential: 'Low' | 'Core' | 'High';
  employees: BenchEmployee[];
}

export interface BenchBoard {
  cells: BenchCellRow[];
  summary: { label: string; count: number }[];
  totalRated: number;
}

const BOX_LABEL: Record<string, 'Low' | 'Core' | 'High'> = { LOW: 'Low', CORE: 'Core', HIGH: 'High' };

// key = `${potentialRating}-${performanceRating}`
const QUADRANT_LABEL: Record<string, string> = {
  'HIGH-HIGH': 'Stars',
  'HIGH-CORE': 'Future leaders',
  'HIGH-LOW': 'Enigma',
  'CORE-HIGH': 'Core performers',
  'CORE-CORE': 'Core players',
  'CORE-LOW': 'Inconsistent',
  'LOW-HIGH': 'Experts',
  'LOW-CORE': 'Trusted pros',
  'LOW-LOW': 'Underperformers',
};

function assertRiskScore(value: unknown): void {
  if (value === undefined || value === null || value === '') return;
  if (!(Number(value) >= 0 && Number(value) <= 100)) throw new Error('Risk score must be from 0 to 100');
}

export class SuccessionService {
  async list(workspaceId: string, db: PrismaClient): Promise<SuccessionPlanRow[]> {
    const rows = await db.successionPlan.findMany({
      where: { workspaceId, deletedAt: null },
      include: PLAN_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<SuccessionPlanRow | null> {
    const row = await db.successionPlan.findFirst({ where: { id, workspaceId, deletedAt: null }, include: PLAN_INCLUDE });
    return row ? toRow(row) : null;
  }

  async create(input: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<SuccessionPlanRow> {
    const role = typeof input.role === 'string' ? input.role.trim() : '';
    if (!role) throw new Error('Key role is required');
    assertRiskScore(input.riskScore);

    const count = await db.successionPlan.count({ where: { workspaceId } });
    const code = `KR-${String(count + 1).padStart(2, '0')}`;

    const riskScore =
      input.riskScore !== undefined && input.riskScore !== null && input.riskScore !== ''
        ? Number(input.riskScore)
        : null;

    const row = await db.successionPlan.create({
      data: {
        workspaceId,
        code,
        role,
        holderEmployeeId: (input.holderEmployeeId as string) || null,
        departmentId: (input.departmentId as string) || null,
        riskLevel: (input.riskLevel ?? 'LOW') as Prisma.SuccessionPlanCreateInput['riskLevel'],
        riskScore,
        riskReason: (input.riskReason as string) || null,
        mitigationSteps: Array.isArray(input.mitigationSteps)
          ? (input.mitigationSteps as string[]).filter(Boolean)
          : [],
        notes: (input.notes as string) || null,
      },
      include: PLAN_INCLUDE,
    });
    return toRow(row);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<SuccessionPlanRow> {
    const existing = await db.successionPlan.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Succession plan not found');

    assertRiskScore(patch.riskScore);

    const data: Prisma.SuccessionPlanUncheckedUpdateInput = {};
    if (typeof patch.role === 'string' && patch.role.trim()) data.role = patch.role.trim();
    if ('holderEmployeeId' in patch) data.holderEmployeeId = (patch.holderEmployeeId as string) || null;
    if ('departmentId' in patch) data.departmentId = (patch.departmentId as string) || null;
    if (patch.riskLevel !== undefined) data.riskLevel = patch.riskLevel as Prisma.SuccessionPlanUncheckedUpdateInput['riskLevel'];
    if ('riskScore' in patch) {
      data.riskScore =
        patch.riskScore === '' || patch.riskScore === null || patch.riskScore === undefined
          ? null
          : Number(patch.riskScore);
    }
    if ('riskReason' in patch) data.riskReason = (patch.riskReason as string) || null;
    if (patch.mitigationSteps !== undefined) {
      data.mitigationSteps = Array.isArray(patch.mitigationSteps) ? (patch.mitigationSteps as string[]).filter(Boolean) : [];
    }
    if ('notes' in patch) data.notes = (patch.notes as string) || null;
    if (patch.lastReviewedAt !== undefined) {
      data.lastReviewedAt = patch.lastReviewedAt ? new Date(patch.lastReviewedAt as string) : null;
    }
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch) data.deletedAt = patch.archivedAt ? new Date(patch.archivedAt as string) : null;

    const row = await db.successionPlan.update({ where: { id }, data, include: PLAN_INCLUDE });
    return toRow(row);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.successionPlan.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Succession plan not found');
    await db.successionPlan.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.successionPlan.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.successionPlan.updateMany({
      where: { id: { in: ids }, workspaceId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return res.count;
  }

  async duplicate(id: string, workspaceId: string, db: PrismaClient): Promise<SuccessionPlanRow> {
    const src = await db.successionPlan.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!src) throw new Error('Succession plan not found');

    const count = await db.successionPlan.count({ where: { workspaceId } });
    const code = `KR-${String(count + 1).padStart(2, '0')}`;

    const row = await db.successionPlan.create({
      data: {
        workspaceId,
        code,
        role: `${src.role} (copy)`,
        holderEmployeeId: src.holderEmployeeId,
        departmentId: src.departmentId,
        riskLevel: src.riskLevel,
        riskScore: src.riskScore,
        riskReason: src.riskReason,
        mitigationSteps: src.mitigationSteps,
        notes: src.notes,
      },
      include: PLAN_INCLUDE,
    });
    return toRow(row);
  }

  async getPipelines(workspaceId: string, db: PrismaClient): Promise<PipelineRow[]> {
    const plans = await db.successionPlan.findMany({
      where: { workspaceId, deletedAt: null },
      include: PLAN_INCLUDE,
      orderBy: { code: 'asc' },
    });

    return plans.map((p) => ({
      roleId: p.code,
      role: p.role,
      department: p.department?.name ?? '—',
      holder: {
        name: fullName(p.holder),
        tenure: p.holder ? computeTenure(p.holder.startDate) : '—',
      },
      lanes: PIPELINE_LANES.map((l) => ({
        lane: l.label,
        people: p.candidates
          .filter((c) => c.lane === l.key)
          .sort((a, b) => b.readinessPct - a.readinessPct)
          .map((c) => ({ name: fullName(c.employee), employeeId: c.employeeId, readinessPct: c.readinessPct })),
      })),
    }));
  }

  async getRisk(workspaceId: string, db: PrismaClient): Promise<RiskRow[]> {
    const plans = await db.successionPlan.findMany({
      where: { workspaceId, deletedAt: null, riskLevel: { in: ['MEDIUM', 'HIGH'] } },
      include: PLAN_INCLUDE,
    });

    return plans
      .map((p) => ({
        roleId: p.code,
        role: p.role,
        department: p.department?.name ?? '—',
        holder: fullName(p.holder),
        riskScore: p.riskScore ?? RISK_SCORE_FALLBACK[p.riskLevel] ?? 50,
        riskLevel: p.riskLevel,
        reason: p.riskReason ?? 'No risk assessment notes recorded yet.',
        mitigation: p.mitigationSteps,
      }))
      .sort((a, b) => b.riskScore - a.riskScore);
  }

  async getBench(workspaceId: string, db: PrismaClient): Promise<BenchBoard> {
    const entries = await db.performanceCalibrationEntry.findMany({
      where: { workspaceId },
      orderBy: { updatedAt: 'desc' },
      include: { employee: { select: { firstName: true, lastName: true, department: { select: { name: true } } } } },
    });

    const latestByEmployee = new Map<string, (typeof entries)[number]>();
    for (const e of entries) {
      if (!latestByEmployee.has(e.employeeId)) latestByEmployee.set(e.employeeId, e);
    }

    const levels = ['LOW', 'CORE', 'HIGH'] as const;
    const cells = new Map<string, BenchCellRow>();
    for (const perf of levels) {
      for (const pot of levels) {
        cells.set(`${pot}-${perf}`, { performance: BOX_LABEL[perf]!, potential: BOX_LABEL[pot]!, employees: [] });
      }
    }

    for (const e of latestByEmployee.values()) {
      const key = `${e.potentialRating}-${e.performanceRating}`;
      cells.get(key)?.employees.push({ name: fullName(e.employee), dept: e.employee.department?.name ?? '—' });
    }

    const summary = Array.from(cells.entries())
      .map(([key, cell]) => ({ label: QUADRANT_LABEL[key] ?? key, count: cell.employees.length }))
      .filter((s) => s.count > 0)
      .sort((a, b) => b.count - a.count);

    return { cells: Array.from(cells.values()), summary, totalRated: latestByEmployee.size };
  }
}

export const successionService = new SuccessionService();

/** Recomputes a plan's stored `readiness` summary from its current candidates (best/soonest lane, or NO_SUCCESSOR). */
export async function recomputeSuccessionPlanReadiness(planId: string, db: PrismaClient): Promise<void> {
  const candidates = await db.successionCandidate.findMany({ where: { planId }, select: { lane: true } });
  let readiness: 'READY_NOW' | 'ONE_TO_TWO_YEARS' | 'THREE_TO_FIVE_YEARS' | 'NO_SUCCESSOR' = 'NO_SUCCESSOR';
  if (candidates.some((c) => c.lane === 'READY_NOW')) readiness = 'READY_NOW';
  else if (candidates.some((c) => c.lane === 'ONE_TO_TWO_YEARS')) readiness = 'ONE_TO_TWO_YEARS';
  else if (candidates.some((c) => c.lane === 'THREE_TO_FIVE_YEARS')) readiness = 'THREE_TO_FIVE_YEARS';
  await db.successionPlan.update({ where: { id: planId }, data: { readiness } });
}
