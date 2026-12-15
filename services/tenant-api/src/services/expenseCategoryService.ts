import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Expense category service — tenant-global master data (not workspace-scoped).
──────────────────────────────────────────────────────────────────── */

export interface ExpenseCategoryRow {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

type ExpenseCategoryModel = Prisma.ExpenseCategoryGetPayload<Record<string, never>>;

function toRow(c: ExpenseCategoryModel): ExpenseCategoryRow {
  return {
    id: c.id,
    code: c.code,
    name: c.name,
    isActive: c.isActive,
    sortOrder: c.sortOrder,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    deletedAt: c.deletedAt?.toISOString() ?? null,
  };
}

export interface CreateExpenseCategoryInput {
  code: string;
  name: string;
  sortOrder?: number;
}

export class ExpenseCategoryService {
  async list(db: PrismaClient): Promise<ExpenseCategoryRow[]> {
    const rows = await db.expenseCategory.findMany({
      where: { deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toRow);
  }

  async getById(id: string, db: PrismaClient): Promise<ExpenseCategoryRow | null> {
    const c = await db.expenseCategory.findFirst({ where: { id, deletedAt: null } });
    return c ? toRow(c) : null;
  }

  async create(input: CreateExpenseCategoryInput, db: PrismaClient): Promise<ExpenseCategoryRow> {
    if (!input.code?.trim()) throw new Error('Category code is required');
    if (!input.name?.trim()) throw new Error('Category name is required');
    const existing = await db.expenseCategory.findUnique({ where: { code: input.code.trim().toLowerCase() } });
    if (existing) throw new Error('A category with this code already exists');

    const category = await db.expenseCategory.create({
      data: {
        code: input.code.trim().toLowerCase(),
        name: input.name.trim(),
        sortOrder: input.sortOrder ?? 0,
      },
    });
    return toRow(category);
  }

  async update(id: string, patch: Record<string, unknown>, db: PrismaClient): Promise<ExpenseCategoryRow> {
    const existing = await db.expenseCategory.findFirst({ where: { id }, select: { id: true } });
    if (!existing) throw new Error('Category not found');

    const data: Prisma.ExpenseCategoryUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (typeof patch.code === 'string' && patch.code.trim()) {
      const code = patch.code.trim().toLowerCase();
      const taken = await db.expenseCategory.findFirst({ where: { code, id: { not: id } }, select: { id: true } });
      if (taken) throw new Error('A category with this code already exists');
      data.code = code;
    }
    if (typeof patch.sortOrder === 'number') data.sortOrder = patch.sortOrder;
    if (typeof patch.isActive === 'boolean') data.isActive = patch.isActive;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const category = await db.expenseCategory.update({ where: { id }, data });
    return toRow(category);
  }

  async softDelete(id: string, db: PrismaClient): Promise<void> {
    const existing = await db.expenseCategory.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Category not found');
    await db.expenseCategory.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.expenseCategory.updateMany({ where: { id: { in: ids } }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.expenseCategory.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }
}

export const expenseCategoryService = new ExpenseCategoryService();
