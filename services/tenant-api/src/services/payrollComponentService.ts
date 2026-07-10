import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Payroll component service — tenant-global master data (not
   workspace-scoped). These are the pay heads (Basic, HRA, Transport,
   Bonus, Overtime, Income Tax, …) assembled into SalaryStructures and
   resolved onto PayrollItems at run time.
──────────────────────────────────────────────────────────────────── */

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
    if (calcType === 'PROGRESSIVE' && !input.taxSchemeId) throw new Error('taxSchemeId is required for PROGRESSIVE components');

    const existing = await db.payrollComponent.findUnique({ where: { code: input.code.trim() } });
    if (existing) throw new Error('A component with this code already exists');

    const component = await db.payrollComponent.create({
      data: {
        code: input.code.trim(),
        name: input.name.trim(),
        type: input.type as Prisma.PayrollComponentCreateInput['type'],
        calcType: calcType as Prisma.PayrollComponentCreateInput['calcType'],
        defaultAmount: input.defaultAmount !== undefined ? Math.round(input.defaultAmount * 100) : undefined,
        defaultPercent: input.defaultPercent,
        formula: input.formula,
        taxSchemeId: input.taxSchemeId,
        taxable: input.taxable ?? true,
        sortOrder: input.sortOrder ?? 0,
      },
    });
    return toRow(component);
  }

  async update(id: string, patch: Record<string, unknown>, db: PrismaClient): Promise<PayrollComponentRow> {
    const existing = await db.payrollComponent.findFirst({ where: { id }, select: { id: true } });
    if (!existing) throw new Error('Payroll component not found');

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

  async softDelete(id: string, db: PrismaClient): Promise<void> {
    const existing = await db.payrollComponent.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Payroll component not found');
    await db.payrollComponent.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.payrollComponent.updateMany({ where: { id: { in: ids } }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.payrollComponent.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }
}

export const payrollComponentService = new PayrollComponentService();
