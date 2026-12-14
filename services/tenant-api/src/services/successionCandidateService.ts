import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { recomputeSuccessionPlanReadiness } from './successionService';

/* ────────────────────────────────────────────────────────────────────
   Succession candidates — successors identified for a SuccessionPlan
   (key role), each placed in a readiness lane with a % score. Every
   mutation recomputes the parent plan's stored `readiness` summary.
──────────────────────────────────────────────────────────────────── */

const CANDIDATE_INCLUDE = {
  employee: { select: { firstName: true, lastName: true, department: { select: { name: true } } } },
} satisfies Prisma.SuccessionCandidateInclude;

type CandidateWithEmployee = Prisma.SuccessionCandidateGetPayload<{ include: typeof CANDIDATE_INCLUDE }>;

export interface SuccessionCandidateRow {
  id: string;
  planId: string;
  employeeId: string;
  name: string;
  department: string;
  lane: string;
  readinessPct: number;
  createdAt: string;
  updatedAt: string;
}

function toRow(c: CandidateWithEmployee): SuccessionCandidateRow {
  return {
    id: c.id,
    planId: c.planId,
    employeeId: c.employeeId,
    name: `${c.employee.firstName} ${c.employee.lastName}`.trim(),
    department: c.employee.department?.name ?? '—',
    lane: c.lane,
    readinessPct: c.readinessPct,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

function clampPct(v: unknown, fallback: number): number {
  if (v === undefined || v === null || v === '') return fallback;
  const n = Number(v);
  if (Number.isNaN(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export class SuccessionCandidateService {
  async list(planId: string | undefined, workspaceId: string, db: PrismaClient): Promise<SuccessionCandidateRow[]> {
    const rows = await db.successionCandidate.findMany({
      where: { workspaceId, ...(planId ? { planId } : {}) },
      include: CANDIDATE_INCLUDE,
      orderBy: { readinessPct: 'desc' },
    });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<SuccessionCandidateRow | null> {
    const row = await db.successionCandidate.findFirst({ where: { id, workspaceId }, include: CANDIDATE_INCLUDE });
    return row ? toRow(row) : null;
  }

  async create(input: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<SuccessionCandidateRow> {
    const planId = input.planId as string | undefined;
    const employeeId = input.employeeId as string | undefined;
    if (!planId) throw new Error('A key role is required');
    if (!employeeId) throw new Error('An employee is required');

    const [plan, employee] = await Promise.all([
      db.successionPlan.findFirst({ where: { id: planId, workspaceId, deletedAt: null }, select: { id: true, holderEmployeeId: true } }),
      db.employee.findFirst({ where: { id: employeeId, workspaceId, deletedAt: null }, select: { id: true } }),
    ]);
    if (!plan) throw new Error('Key role not found');
    if (!employee) throw new Error('Employee not found');
    if (plan.holderEmployeeId === employeeId) throw new Error('This employee already holds the role, so they cannot be its successor');

    const existing = await db.successionCandidate.findUnique({ where: { planId_employeeId: { planId, employeeId } } });
    if (existing) throw new Error('This employee is already a successor for this role');

    const lane = (input.lane ?? 'READY_NOW') as Prisma.SuccessionCandidateCreateInput['lane'];
    const readinessPct = clampPct(input.readinessPct, 50);

    const row = await db.successionCandidate.create({
      data: { workspaceId, planId, employeeId, lane, readinessPct },
      include: CANDIDATE_INCLUDE,
    });
    await recomputeSuccessionPlanReadiness(planId, db);
    return toRow(row);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<SuccessionCandidateRow> {
    const existing = await db.successionCandidate.findFirst({ where: { id, workspaceId }, select: { id: true, planId: true, readinessPct: true } });
    if (!existing) throw new Error('Successor not found');

    const data: Prisma.SuccessionCandidateUpdateInput = {};
    if (patch.lane !== undefined) data.lane = patch.lane as Prisma.SuccessionCandidateUpdateInput['lane'];
    if (patch.readinessPct !== undefined) data.readinessPct = clampPct(patch.readinessPct, existing.readinessPct);

    const row = await db.successionCandidate.update({ where: { id }, data, include: CANDIDATE_INCLUDE });
    await recomputeSuccessionPlanReadiness(existing.planId, db);
    return toRow(row);
  }

  async remove(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.successionCandidate.findFirst({ where: { id, workspaceId }, select: { id: true, planId: true } });
    if (!existing) throw new Error('Successor not found');
    await db.successionCandidate.delete({ where: { id } });
    await recomputeSuccessionPlanReadiness(existing.planId, db);
  }
}

export const successionCandidateService = new SuccessionCandidateService();
