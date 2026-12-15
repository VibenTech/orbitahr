import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { assertValidFormula, FormulaError } from '../utils/formula';

/* ────────────────────────────────────────────────────────────────────
   Payroll component service — tenant-global master data (not
   workspace-scoped). These are the pay heads (Basic, HRA, Transport,
   Bonus, Overtime, Income Tax, …) assembled into SalaryStructures and
   resolved onto PayrollItems at run time.
──────────────────────────────────────────────────────────────────── */

/** Names a formula may reference in addition to other pay-head codes.
 *  Mirrors the scope built in payrollService.resolveEmployeeLines(). */
const FORMULA_BUILTINS = ['base', 'gross', 'periods'];

/** Reject a broken formula when it is saved, not when payroll runs — by which
 *  point it would fail the whole batch. Validated against every pay-head code
 *  in the catalog, so a typo'd reference is caught here. */
async function validateFormula(formula: string | null | undefined, db: PrismaClient): Promise<void> {
  if (!formula?.trim()) throw new Error('A formula is required for FORMULA components');
  const codes = await db.payrollComponent.findMany({
    where: { deletedAt: null },
    select: { code: true },
  });
  try {
    assertValidFormula(formula, [...FORMULA_BUILTINS, ...codes.map((c) => c.code)]);
  } catch (error) {
    throw new Error(error instanceof FormulaError ? error.message : 'Invalid formula');
  }
}

export interface PayrollComponentRow {
  id: string;
  code: string;
  name: string;
  type: string;
  calcType: string;
  /** Major currency units (e.g. dollars). */
  defaultAmount: number | null;
  defaultPercent: number | null;
  formula: string | null;
  taxSchemeId: string | null;
  taxable: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

type ComponentModel = Prisma.PayrollComponentGetPayload<Record<string, never>>;

function toRow(c: ComponentModel): PayrollComponentRow {
  return {
    id: c.id,
    code: c.code,
    name: c.name,
    type: c.type,
    calcType: c.calcType,
    defaultAmount: c.defaultAmount !== null ? c.defaultAmount / 100 : null,
    defaultPercent: c.defaultPercent !== null ? Number(c.defaultPercent) : null,
    formula: c.formula,
    taxSchemeId: c.taxSchemeId,
    taxable: c.taxable,
    isActive: c.isActive,
    sortOrder: c.sortOrder,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    deletedAt: c.deletedAt?.toISOString() ?? null,
  };
}

export interface CreatePayrollComponentInput {
  code: string;
  name: string;
  type: string;
  calcType?: string;
  /** Major currency units (e.g. dollars) — converted to cents for storage. */
  defaultAmount?: number;
  defaultPercent?: number;
  formula?: string;
  taxSchemeId?: string;
  taxable?: boolean;
  sortOrder?: number;
}

const VALID_TYPES = ['EARNING', 'DEDUCTION', 'EMPLOYER_CONTRIBUTION', 'TAX'];
const VALID_CALC_TYPES = ['FIXED', 'PERCENT_OF_BASE', 'FORMULA', 'PROGRESSIVE'];

/** The engine trusts these as they are, so a negative deduction would raise someone's pay. */
export function assertPayFigures(amount: unknown, percent: unknown): void {
  if (amount !== undefined && amount !== null && !(Number(amount) >= 0 && Number.isFinite(Number(amount)))) {
    throw new Error('Amount must be zero or more');
  }
  if (percent !== undefined && percent !== null && !(Number(percent) >= 0 && Number(percent) <= 100)) {
    throw new Error('Percent must be between 0 and 100');
  }
}

export class PayrollComponentService {
  async list(db: PrismaClient): Promise<PayrollComponentRow[]> {
    const rows = await db.payrollComponent.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toRow);
  }

  async getById(id: string, db: PrismaClient): Promise<PayrollComponentRow | null> {
    const c = await db.payrollComponent.findFirst({ where: { id, deletedAt: null } });
    return c ? toRow(c) : null;
  }

  async create(input: CreatePayrollComponentInput, db: PrismaClient): Promise<PayrollComponentRow> {
    if (!input.code?.trim()) throw new Error('Component code is required');
    if (!input.name?.trim()) throw new Error('Component name is required');
    if (!VALID_TYPES.includes(input.type)) throw new Error(`Type must be one of ${VALID_TYPES.join(', ')}`);
    const calcType = input.calcType ?? 'FIXED';
    if (!VALID_CALC_TYPES.includes(calcType)) throw new Error(`calcType must be one of ${VALID_CALC_TYPES.join(', ')}`);
    if (calcType === 'PROGRESSIVE' && !input.taxSchemeId) throw new Error('Choose a tax scheme for a progressive component');
    assertPayFigures(input.defaultAmount, input.defaultPercent);
    if (calcType === 'FORMULA') await validateFormula(input.formula, db);

    const existing = await db.payrollComponent.findUnique({ where: { code: input.code.trim() } });
    if (existing && !existing.deletedAt) throw new Error('A component with this code already exists');

    // Every nullable column is written explicitly (never left `undefined`) so
    // reviving a soft-deleted row below yields the same result as a fresh
    // insert, rather than inheriting leftovers from the old definition.
    const data = {
      code: input.code.trim(),
      name: input.name.trim(),
      type: input.type as Prisma.PayrollComponentCreateInput['type'],
      calcType: calcType as Prisma.PayrollComponentCreateInput['calcType'],
      defaultAmount: input.defaultAmount !== undefined ? Math.round(input.defaultAmount * 100) : null,
      defaultPercent: input.defaultPercent ?? null,
      formula: input.formula ?? null,
      taxSchemeId: input.taxSchemeId ?? null,
      taxable: input.taxable ?? true,
      sortOrder: input.sortOrder ?? 0,
    };

    if (existing) {
      // `code` is globally unique, so a soft-deleted row still holds the code
      // and a plain insert would hit P2002. Revive that row with the new
      // definition instead of dead-ending the admin on a code they can see is
      // "gone" but cannot reuse.
      const revived = await db.payrollComponent.update({
        where: { id: existing.id },
        data: { ...data, isActive: true, deletedAt: null },
      });
      return toRow(revived);
    }

    const component = await db.payrollComponent.create({ data });
    return toRow(component);
  }

  async update(id: string, patch: Record<string, unknown>, db: PrismaClient): Promise<PayrollComponentRow> {
    const existing = await db.payrollComponent.findFirst({
      where: { id },
      select: { id: true, calcType: true, taxSchemeId: true, formula: true },
    });
    if (!existing) throw new Error('Payroll component not found');

    // Same guard create() applies: a PROGRESSIVE component with no bracket table
    // silently resolves to 0 in the payroll engine. Check the post-patch state,
    // since either half of the pair can be the one changing.
    const nextCalcType = typeof patch.calcType === 'string' && VALID_CALC_TYPES.includes(patch.calcType)
      ? patch.calcType
      : existing.calcType;
    const nextTaxSchemeId = typeof patch.taxSchemeId === 'string' || patch.taxSchemeId === null
      ? patch.taxSchemeId
      : existing.taxSchemeId;
    if (nextCalcType === 'PROGRESSIVE' && !nextTaxSchemeId) {
      throw new Error('Choose a tax scheme for a progressive component');
    }

    const nextFormula = typeof patch.formula === 'string' || patch.formula === null
      ? (patch.formula as string | null)
      : existing.formula;
    if (nextCalcType === 'FORMULA') await validateFormula(nextFormula, db);

    assertPayFigures(patch.defaultAmount, patch.defaultPercent);

    const data: Prisma.PayrollComponentUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (typeof patch.type === 'string' && VALID_TYPES.includes(patch.type)) data.type = patch.type as Prisma.PayrollComponentUpdateInput['type'];
    if (typeof patch.calcType === 'string' && VALID_CALC_TYPES.includes(patch.calcType)) data.calcType = patch.calcType as Prisma.PayrollComponentUpdateInput['calcType'];
    if (patch.defaultAmount !== undefined) data.defaultAmount = patch.defaultAmount === null ? null : Math.round(Number(patch.defaultAmount) * 100);
    if (patch.defaultPercent !== undefined) data.defaultPercent = patch.defaultPercent === null ? null : Number(patch.defaultPercent);
    if (typeof patch.formula === 'string' || patch.formula === null) data.formula = patch.formula as string | null;
    if (typeof patch.taxSchemeId === 'string' || patch.taxSchemeId === null) {
      data.taxScheme = patch.taxSchemeId ? { connect: { id: patch.taxSchemeId as string } } : { disconnect: true };
    }
    if (typeof patch.taxable === 'boolean') data.taxable = patch.taxable;
    if (typeof patch.isActive === 'boolean') data.isActive = patch.isActive;
    if (typeof patch.sortOrder === 'number') data.sortOrder = patch.sortOrder;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const component = await db.payrollComponent.update({ where: { id }, data });
    return toRow(component);
  }

  /** A pay head wired into a live salary structure cannot be removed — payroll
   *  would silently drop that line for every employee on the structure. The
   *  schema says as much (Restrict on component): in-use heads are deactivated
   *  (`isActive: false`), never deleted. Historical PayrollItemComponent rows
   *  are deliberately not checked — past payslips must stay readable. */
  private async assertNotUsedByStructure(ids: string[], db: PrismaClient): Promise<void> {
    if (ids.length === 0) return;
    const inUse = await db.salaryStructureComponent.findMany({
      where: { componentId: { in: ids }, structure: { deletedAt: null } },
      select: { component: { select: { code: true } } },
    });
    if (inUse.length > 0) {
      const codes = [...new Set(inUse.map((r) => r.component.code))].sort().join(', ');
      throw new Error(`Cannot delete component(s) in use by a salary structure: ${codes}. Deactivate them instead.`);
    }
  }

  async softDelete(id: string, db: PrismaClient): Promise<void> {
    const existing = await db.payrollComponent.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Payroll component not found');
    await this.assertNotUsedByStructure([id], db);
    await db.payrollComponent.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.payrollComponent.updateMany({ where: { id: { in: ids } }, data: { deletedAt: null } });
      return res.count;
    }
    await this.assertNotUsedByStructure(ids, db);
    const res = await db.payrollComponent.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }
}

export const payrollComponentService = new PayrollComponentService();
