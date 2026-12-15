import { REAL_STAFF } from '../utils/placeholderOwner';
import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   9-box calibration service. Ratings are entered per employee per
   cycle; each employee's cycle-average review score is joined in for
   context. Not a plain CRUD resource — keyed by (cycleId, employeeId).
──────────────────────────────────────────────────────────────────── */

export interface CalibrationEntryRow {
  employeeId: string;
  employeeName: string;
  department: string;
  avgScore: number | null;
  performanceRating: string;
  potentialRating: string;
  notes: string | null;
  rated: boolean;
}

export interface DepartmentAverage {
  department: string;
  avgScore: number;
}

export interface CalibrationBoard {
  cycleId: string;
  entries: CalibrationEntryRow[];
  departmentAverages: DepartmentAverage[];
}

function scoreToRating(avg: number | null): 'LOW' | 'CORE' | 'HIGH' {
  if (avg === null) return 'CORE';
  if (avg >= 4.2) return 'HIGH';
  if (avg >= 3) return 'CORE';
  return 'LOW';
}

export class PerformanceCalibrationService {
  async getBoard(cycleId: string, workspaceId: string, db: PrismaClient): Promise<CalibrationBoard> {
    const cycle = await db.performanceCycle.findFirst({ where: { id: cycleId, workspaceId, deletedAt: null }, select: { id: true } });
    if (!cycle) throw new Error('Cycle not found');

    const [employees, reviews, entries] = await Promise.all([
      db.employee.findMany({
        where: { workspaceId, deletedAt: null, status: 'ACTIVE', ...REAL_STAFF },
        select: { id: true, firstName: true, lastName: true, department: { select: { name: true } } },
        orderBy: { firstName: 'asc' },
      }),
      db.performanceReview.findMany({
        where: { workspaceId, cycleId, deletedAt: null, score: { not: null } },
        select: { employeeId: true, score: true },
      }),
      db.performanceCalibrationEntry.findMany({ where: { workspaceId, cycleId } }),
    ]);

    const scoresByEmployee = new Map<string, number[]>();
    for (const r of reviews) {
      const list = scoresByEmployee.get(r.employeeId) ?? [];
      list.push(Number(r.score));
      scoresByEmployee.set(r.employeeId, list);
    }
    const entryByEmployee = new Map(entries.map((e) => [e.employeeId, e]));

    const relevantEmployees = employees.filter((e) => scoresByEmployee.has(e.id) || entryByEmployee.has(e.id));

    const entryRows: CalibrationEntryRow[] = relevantEmployees.map((e) => {
      const scores = scoresByEmployee.get(e.id) ?? [];
      const avgScore = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null;
      const existing = entryByEmployee.get(e.id);
      return {
        employeeId: e.id,
        employeeName: `${e.firstName} ${e.lastName}`.trim(),
        department: e.department.name,
        avgScore,
        performanceRating: existing?.performanceRating ?? scoreToRating(avgScore),
        potentialRating: existing?.potentialRating ?? 'CORE',
        notes: existing?.notes ?? null,
        rated: !!existing,
      };
    });

    const byDept = new Map<string, number[]>();
    for (const row of entryRows) {
      if (row.avgScore === null) continue;
      const list = byDept.get(row.department) ?? [];
      list.push(row.avgScore);
      byDept.set(row.department, list);
    }
    const departmentAverages: DepartmentAverage[] = Array.from(byDept.entries()).map(([department, scores]) => ({
      department,
      avgScore: Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10,
    }));

    return { cycleId, entries: entryRows, departmentAverages };
  }

  async setRating(
    employeeId: string,
    input: { cycleId: string; performanceRating?: string; potentialRating?: string; notes?: string },
    workspaceId: string,
    db: PrismaClient,
  ): Promise<CalibrationEntryRow> {
    if (!input.cycleId) throw new Error('Cycle is required');
    const [cycle, employee] = await Promise.all([
      db.performanceCycle.findFirst({ where: { id: input.cycleId, workspaceId, deletedAt: null }, select: { id: true } }),
      db.employee.findFirst({ where: { id: employeeId, workspaceId, deletedAt: null }, select: { id: true, firstName: true, lastName: true, department: { select: { name: true } } } }),
    ]);
    if (!cycle) throw new Error('Cycle not found');
    if (!employee) throw new Error('Employee not found');

    const existing = await db.performanceCalibrationEntry.findUnique({ where: { cycleId_employeeId: { cycleId: input.cycleId, employeeId } } });
    const row = await db.performanceCalibrationEntry.upsert({
      where: { cycleId_employeeId: { cycleId: input.cycleId, employeeId } },
      create: {
        workspaceId,
        cycleId: input.cycleId,
        employeeId,
        performanceRating: (input.performanceRating ?? existing?.performanceRating ?? 'CORE') as Prisma.PerformanceCalibrationEntryCreateInput['performanceRating'],
        potentialRating: (input.potentialRating ?? existing?.potentialRating ?? 'CORE') as Prisma.PerformanceCalibrationEntryCreateInput['potentialRating'],
        notes: input.notes,
      },
      update: {
        ...(input.performanceRating !== undefined ? { performanceRating: input.performanceRating as Prisma.PerformanceCalibrationEntryUpdateInput['performanceRating'] } : {}),
        ...(input.potentialRating !== undefined ? { potentialRating: input.potentialRating as Prisma.PerformanceCalibrationEntryUpdateInput['potentialRating'] } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
    });

    const scores = await db.performanceReview.findMany({
      where: { workspaceId, cycleId: input.cycleId, employeeId, deletedAt: null, score: { not: null } },
      select: { score: true },
    });
    const avgScore = scores.length ? Math.round((scores.reduce((a, b) => a + Number(b.score), 0) / scores.length) * 10) / 10 : null;

    return {
      employeeId,
      employeeName: `${employee.firstName} ${employee.lastName}`.trim(),
      department: employee.department.name,
      avgScore,
      performanceRating: row.performanceRating,
      potentialRating: row.potentialRating,
      notes: row.notes,
      rated: true,
    };
  }
}

export const performanceCalibrationService = new PerformanceCalibrationService();
