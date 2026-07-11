import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Salary revision service — append-only compensation change log.
   Distinct from EmployeeCompensation (which the payroll engine reads):
   this is a human-readable audit trail of raises/adjustments.
──────────────────────────────────────────────────────────────────── */

const REVISION_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true } },
  currency: { select: { id: true, code: true, symbol: true } },
} satisfies Prisma.SalaryRevisionInclude;

type RevisionWithRelations = Prisma.SalaryRevisionGetPayload<{ include: typeof REVISION_INCLUDE }>;

export interface SalaryRevisionRow {
  id: string;
  employeeId: string;
  employeeName: string;
  /** Major currency units (e.g. dollars). */
  salary: number;
  currency: string | null;
  currencySymbol: string | null;
  effectiveDate: string;
  reason: string | null;
  changePercent: number | null;
  status: string;
  notes: string | null;
  createdAt: string;
}

function toRow(r: RevisionWithRelations): SalaryRevisionRow {
  return {
    id: r.id,
    employeeId: r.employeeId,
    employeeName: `${r.employee.firstName} ${r.employee.lastName}`.trim(),
    salary: r.salary / 100,
    currency: r.currency?.code ?? null,
    currencySymbol: r.currency?.symbol ?? null,
    effectiveDate: r.effectiveDate.toISOString(),
    reason: r.reason,
    changePercent: r.changePercent !== null ? Number(r.changePercent) : null,
    status: r.status,
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
  };
}

export interface CreateRevisionInput {
  employeeId: string;
  /** Major currency units (e.g. dollars) — converted to cents for storage. */
  salary: number;
  currencyId?: string;
  effectiveDate?: string;
  reason?: string;
  notes?: string;
}

export class SalaryRevisionService {
  async list(workspaceId: string, db: PrismaClient, employeeId?: string): Promise<SalaryRevisionRow[]> {
    const rows = await db.salaryRevision.findMany({
      where: { workspaceId, deletedAt: null, ...(employeeId ? { employeeId } : {}) },
      include: REVISION_INCLUDE,
      orderBy: { effectiveDate: 'desc' },
      take: 500,
    });
    return rows.map(toRow);
  }

  async create(input: CreateRevisionInput, workspaceId: string, db: PrismaClient): Promise<SalaryRevisionRow> {
    if (!input.employeeId) throw new Error('Employee is required');
    if (!input.salary || input.salary <= 0) throw new Error('Salary must be greater than zero');

    const employee = await db.employee.findFirst({ where: { id: input.employeeId, workspaceId }, select: { id: true } });
    if (!employee) throw new Error('Employee not found in this workspace');

    const newSalaryCents = Math.round(input.salary * 100);

    // changePercent is computed against the employee's most recent revision, if any.
    const previous = await db.salaryRevision.findFirst({
      where: { employeeId: input.employeeId, workspaceId, deletedAt: null },
      orderBy: { effectiveDate: 'desc' },
      select: { salary: true },
    });
    const changePercent = previous && previous.salary > 0
      ? Math.round(((newSalaryCents - previous.salary) / previous.salary) * 10000) / 100
      : null;

    const revision = await db.salaryRevision.create({
      data: {
        workspaceId,
        employeeId: input.employeeId,
        salary: newSalaryCents,
        currencyId: input.currencyId,
        effectiveDate: input.effectiveDate ? new Date(input.effectiveDate) : new Date(),
        reason: input.reason,
        changePercent,
        notes: input.notes,
        status: 'APPROVED',
      },
      include: REVISION_INCLUDE,
    });
    return toRow(revision);
  }
}

export const salaryRevisionService = new SalaryRevisionService();
