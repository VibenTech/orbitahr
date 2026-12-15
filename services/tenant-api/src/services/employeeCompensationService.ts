import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { closeSupersededRow, planCompensationTransition } from '../utils/compensationPeriod';

/* ────────────────────────────────────────────────────────────────────
   Employee compensation service — effective-dated. THE input the
   payroll engine reads per employee: base salary, frequency,
   currency, structure. Only one open row (effectiveTo IS NULL) may
   exist per employee — a DB partial-unique index enforces this;
   create() closes the prior open row in the same transaction to
   respect it.
──────────────────────────────────────────────────────────────────── */

const COMPENSATION_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true, departmentId: true, status: true } },
  structure: { select: { id: true, name: true } },
  currency: { select: { id: true, code: true, symbol: true } },
  overrides: {
    include: { component: { select: { id: true, code: true, name: true } } },
  },
} satisfies Prisma.EmployeeCompensationInclude;

type CompensationWithRelations = Prisma.EmployeeCompensationGetPayload<{ include: typeof COMPENSATION_INCLUDE }>;

export interface EmployeeCompensationRow {
  id: string;
  employeeId: string;
  employeeName: string;
  departmentId: string | null;
  employeeStatus: string;
  structureId: string | null;
  structureName: string | null;
  /** Major currency units (e.g. dollars) — per payFrequency period. */
  baseSalary: number;
  payFrequency: string;
  currencyId: string | null;
  currency: string | null;
  currencySymbol: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  reason: string | null;
  overrides: Array<{ id: string; componentId: string; componentName: string; amount: number | null; percentOfBase: number | null }>;
  createdAt: string;
  updatedAt: string;
}

function toRow(c: CompensationWithRelations): EmployeeCompensationRow {
  return {
    id: c.id,
    employeeId: c.employeeId,
    employeeName: `${c.employee.firstName} ${c.employee.lastName}`.trim(),
    departmentId: c.employee.departmentId,
    employeeStatus: c.employee.status,
    structureId: c.structureId,
    structureName: c.structure?.name ?? null,
    baseSalary: c.baseSalary / 100,
    payFrequency: c.payFrequency,
    currencyId: c.currencyId,
    currency: c.currency?.code ?? null,
    currencySymbol: c.currency?.symbol ?? null,
    effectiveFrom: c.effectiveFrom.toISOString(),
    effectiveTo: c.effectiveTo?.toISOString() ?? null,
    reason: c.reason,
    overrides: c.overrides.map((o) => ({
      id: o.id,
      componentId: o.componentId,
      componentName: o.component.name,
      amount: o.amount !== null ? o.amount / 100 : null,
      percentOfBase: o.percentOfBase !== null ? Number(o.percentOfBase) : null,
    })),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

export interface CreateCompensationInput {
  employeeId: string;
  structureId?: string;
  /** Major currency units (e.g. dollars) — converted to cents for storage. */
  baseSalary: number;
  payFrequency?: string;
  currencyId?: string;
  effectiveFrom?: string;
  reason?: string;
}

export class EmployeeCompensationService {
  async list(workspaceId: string, db: PrismaClient, employeeId?: string): Promise<EmployeeCompensationRow[]> {
    const rows = await db.employeeCompensation.findMany({
      where: { workspaceId, ...(employeeId ? { employeeId } : {}) },
      include: COMPENSATION_INCLUDE,
      orderBy: { effectiveFrom: 'desc' },
      take: 500,
    });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<EmployeeCompensationRow | null> {
    const c = await db.employeeCompensation.findFirst({ where: { id, workspaceId }, include: COMPENSATION_INCLUDE });
    return c ? toRow(c) : null;
  }

  /** The employee's current (open) compensation row, if any. */
  async getCurrent(employeeId: string, workspaceId: string, db: PrismaClient): Promise<EmployeeCompensationRow | null> {
    const c = await db.employeeCompensation.findFirst({
      where: { employeeId, workspaceId, effectiveTo: null },
      include: COMPENSATION_INCLUDE,
    });
    return c ? toRow(c) : null;
  }

  async create(input: CreateCompensationInput, workspaceId: string, db: PrismaClient): Promise<EmployeeCompensationRow> {
    if (!input.employeeId) throw new Error('Employee is required');
    if (!Number.isFinite(input.baseSalary) || input.baseSalary <= 0) throw new Error('Base salary must be greater than zero');

    const employee = await db.employee.findFirst({ where: { id: input.employeeId, workspaceId }, select: { id: true } });
    if (!employee) throw new Error('Employee not found in this workspace');

    const effectiveFrom = input.effectiveFrom ? new Date(input.effectiveFrom) : new Date();

    const created = await db.$transaction(async (tx) => {
      const open = await tx.employeeCompensation.findFirst({
        where: { employeeId: input.employeeId, workspaceId, effectiveTo: null },
        select: { id: true, effectiveFrom: true, structureId: true, currencyId: true, payFrequency: true, overrides: true },
      });
      // The DB forbids effectiveTo <= effectiveFrom, so a same-day or back-dated
      // change cannot simply close the open row — see utils/compensationPeriod.
      const plan = planCompensationTransition(open, effectiveFrom);

      // Whatever the form left blank stays as it was: a new base salary must not
      // quietly strip someone's pay structure or per-employee overrides.
      const data = {
        workspaceId,
        employeeId: input.employeeId,
        structureId: input.structureId || open?.structureId || null,
        baseSalary: Math.round(input.baseSalary * 100),
        payFrequency: (input.payFrequency as Prisma.EmployeeCompensationCreateInput['payFrequency']) ?? open?.payFrequency ?? 'MONTHLY',
        currencyId: input.currencyId || open?.currencyId || null,
        effectiveFrom,
        reason: input.reason ?? null,
      };

      if (plan.action === 'replace') {
        return tx.employeeCompensation.update({
          where: { id: plan.replaceId },
          data,
          include: COMPENSATION_INCLUDE,
        });
      }

      await closeSupersededRow(tx, plan, effectiveFrom);
      const keepOverrides = open?.overrides.length && data.structureId === open.structureId;
      return tx.employeeCompensation.create({
        data: {
          ...data,
          ...(keepOverrides
            ? { overrides: { create: open.overrides.map((o) => ({ componentId: o.componentId, amount: o.amount, percentOfBase: o.percentOfBase, note: o.note })) } }
            : {}),
        },
        include: COMPENSATION_INCLUDE,
      });
    });
    return toRow(created);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<EmployeeCompensationRow> {
    const existing = await db.employeeCompensation.findFirst({ where: { id, workspaceId }, select: { id: true, effectiveTo: true } });
    if (!existing) throw new Error('Compensation record not found');
    if (existing.effectiveTo !== null) throw new Error('Only the current (open) compensation record can be edited — create a new one to revise it');

    const data: Prisma.EmployeeCompensationUpdateInput = {};
    if (typeof patch.structureId === 'string' || patch.structureId === null) {
      data.structure = patch.structureId ? { connect: { id: patch.structureId as string } } : { disconnect: true };
    }
    if (patch.baseSalary !== undefined) {
      const baseSalary = Number(patch.baseSalary);
      if (!Number.isFinite(baseSalary) || baseSalary <= 0) throw new Error('Base salary must be greater than zero');
      data.baseSalary = Math.round(baseSalary * 100);
    }
    if (typeof patch.payFrequency === 'string') data.payFrequency = patch.payFrequency as Prisma.EmployeeCompensationUpdateInput['payFrequency'];
    if (typeof patch.currencyId === 'string' || patch.currencyId === null) {
      data.currency = patch.currencyId ? { connect: { id: patch.currencyId as string } } : { disconnect: true };
    }
    if (typeof patch.reason === 'string') data.reason = patch.reason;

    const updated = await db.employeeCompensation.update({ where: { id }, data, include: COMPENSATION_INCLUDE });
    return toRow(updated);
  }

  /** Replace per-employee component overrides. */
  async setOverrides(
    compensationId: string,
    overrides: Array<{ componentId: string; amount?: number; percentOfBase?: number; note?: string }>,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<EmployeeCompensationRow> {
    const existing = await db.employeeCompensation.findFirst({ where: { id: compensationId, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Compensation record not found');

    for (const o of overrides) {
      if ([o.amount, o.percentOfBase].some((n) => n != null && !(Number(n) >= 0))) throw new Error('Component amounts cannot be negative');
    }

    await db.$transaction([
      db.employeeCompensationComponent.deleteMany({ where: { compensationId } }),
      db.employeeCompensationComponent.createMany({
        data: overrides.map((o) => ({
          compensationId,
          componentId: o.componentId,
          amount: o.amount !== undefined ? Math.round(o.amount * 100) : undefined,
          percentOfBase: o.percentOfBase,
          note: o.note,
        })),
      }),
    ]);

    const updated = await db.employeeCompensation.findFirstOrThrow({ where: { id: compensationId }, include: COMPENSATION_INCLUDE });
    return toRow(updated);
  }
}

export const employeeCompensationService = new EmployeeCompensationService();
