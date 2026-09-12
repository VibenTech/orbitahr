import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { serializableTransaction } from '../utils/serializableTransaction';
import { closeSupersededRow, planCompensationTransition } from '../utils/compensationPeriod';

/* ────────────────────────────────────────────────────────────────────
   Salary revision service — compensation change log with same-day corrections.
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
    if (!Number.isFinite(input.salary) || input.salary <= 0) throw new Error('Salary must be greater than zero');

    const employee = await db.employee.findFirst({ where: { id: input.employeeId, workspaceId }, select: { id: true } });
    if (!employee) throw new Error('Employee not found in this workspace');

    const newSalaryCents = Math.round(input.salary * 100);

    const effectiveDate = input.effectiveDate ? new Date(input.effectiveDate) : new Date();
    if (Number.isNaN(effectiveDate.getTime())) throw new Error('Effective date must be a valid date');
    // Compensation dates are calendar days, including corrections submitted with a timestamp.
    effectiveDate.setUTCHours(0, 0, 0, 0);
    const nextDay = new Date(effectiveDate.getTime() + 86_400_000);

    // A revision is created APPROVED, and the payroll engine reads only
    // EmployeeCompensation — so writing the log without advancing compensation
    // would mean an approved raise never reaches anyone's payslip. Both writes
    // happen in one transaction: the audit trail and the figure payroll pays
    // must never disagree.
    const revision = await serializableTransaction(db, async (tx) => {
      const existingSameDate = await tx.salaryRevision.findFirst({
        where: { employeeId: input.employeeId, workspaceId, deletedAt: null, effectiveDate: { gte: effectiveDate, lt: nextDay } },
        orderBy: { createdAt: 'desc' },
      });
      const later = await tx.salaryRevision.findFirst({
        where: { employeeId: input.employeeId, workspaceId, deletedAt: null, effectiveDate: { gte: nextDay } },
        select: { id: true },
      });
      if (later) throw new Error('Effective date cannot be before the latest salary revision');
      const previous = await tx.salaryRevision.findFirst({
        where: { employeeId: input.employeeId, workspaceId, deletedAt: null, effectiveDate: { lt: effectiveDate } },
        orderBy: { effectiveDate: 'desc' },
        select: { salary: true },
      });
      const changePercent = previous && previous.salary > 0
        ? Math.round(((newSalaryCents - previous.salary) / previous.salary) * 10000) / 100
        : null;
      const current = await tx.employeeCompensation.findFirst({
        where: { employeeId: input.employeeId, workspaceId, effectiveTo: null },
        select: {
          id: true, effectiveFrom: true, structureId: true, payFrequency: true, currencyId: true,
          overrides: { select: { componentId: true, amount: true, percentOfBase: true } },
        },
      });

      // The DB forbids effectiveTo <= effectiveFrom, so a same-day or back-dated
      // raise cannot just close the open row — see utils/compensationPeriod.
      const plan = planCompensationTransition(current, effectiveDate);

      // A raise changes the salary, not the pay design — carry the employee's
      // structure, frequency, currency and per-employee overrides forward, or
      // the raise would silently strip them off their payslip.
      const compensation = {
        workspaceId,
        employeeId: input.employeeId,
        baseSalary: newSalaryCents,
        structureId: current?.structureId ?? null,
        payFrequency: current?.payFrequency ?? 'MONTHLY',
        currencyId: input.currencyId ?? current?.currencyId ?? null,
        effectiveFrom: effectiveDate,
        reason: input.reason ?? 'Salary revision',
      };

      if (plan.action === 'replace') {
        // Same-day correction: overwrite the open row, leaving its overrides in
        // place (they already belong to this record).
        await tx.employeeCompensation.update({ where: { id: plan.replaceId }, data: compensation });
      } else {
        await closeSupersededRow(tx, plan, effectiveDate);
        await tx.employeeCompensation.create({
          data: {
            ...compensation,
            ...(current?.overrides.length
              ? {
                  overrides: {
                    create: current.overrides.map((o) => ({
                      componentId: o.componentId,
                      amount: o.amount,
                      percentOfBase: o.percentOfBase,
                    })),
                  },
                }
              : {}),
          },
        });
      }

      const data = {
        workspaceId,
        employeeId: input.employeeId,
        salary: newSalaryCents,
        currencyId: input.currencyId ?? current?.currencyId ?? null,
        effectiveDate,
        reason: input.reason,
        changePercent,
        notes: input.notes,
        status: 'APPROVED' as const,
      };
      // Correct the audit entry alongside the compensation row. The percentage
      // remains relative to the prior day's revision, never the superseded value.
      return existingSameDate
        ? tx.salaryRevision.update({ where: { id: existingSameDate.id }, data, include: REVISION_INCLUDE })
        : tx.salaryRevision.create({ data, include: REVISION_INCLUDE });
    });

    return toRow(revision);
  }
}

export const salaryRevisionService = new SalaryRevisionService();
