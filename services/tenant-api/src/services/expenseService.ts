import type { Prisma, PrismaClient, ExpenseStatus } from '@prisma/tenant-client';
import { calendarDay, getWorkspaceTimezone } from '../utils/workspaceTime';
import { shortDay } from '../utils/shortDay';
import { NotificationService } from './notificationService';
import type { PermissionScope } from '../utils/permissionScope';

/* ────────────────────────────────────────────────────────────────────
   Expense service — enterprise (workspace-scoped) schema.
   Flat model: one row per expense (no claim/item split, no policy
   enforcement, no travel/card/OCR/sync tables in this schema).
   Status is a direct outcome value: PENDING → APPROVED|REJECTED →
   REIMBURSED (matches the direct-mutation convention already used by
   LeaveRequest.status — no generic ApprovalWorkflow wiring here).
──────────────────────────────────────────────────────────────────── */

const notificationService = new NotificationService();

const EXPENSE_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true, departmentId: true, managerId: true } },
  category: { select: { id: true, name: true, code: true } },
  currency: { select: { id: true, code: true, symbol: true } },
} satisfies Prisma.ExpenseInclude;

type ExpenseWithRelations = Prisma.ExpenseGetPayload<{ include: typeof EXPENSE_INCLUDE }>;

/** "Travel claim (Careem, Dec 14)" */
function claimLabel(e: ExpenseWithRelations): string {
  return `${e.category.name} claim (${[e.merchant, shortDay(e.date)].filter(Boolean).join(', ')})`;
}

const VALID_TRANSITIONS: Record<ExpenseStatus, ExpenseStatus[]> = {
  PENDING: ['APPROVED', 'REJECTED'],
  APPROVED: ['REIMBURSED'],
  REJECTED: [],
  REIMBURSED: [],
};

export interface ExpenseRow {
  id: string;
  employeeId: string;
  employeeName: string;
  departmentId: string | null;
  categoryId: string;
  category: string;
  /** Category natural key (e.g. "software") — stable for icon/color lookups; `category` is the display name. */
  categoryCode: string;
  /** Major currency units (e.g. dollars). */
  amount: number;
  currencyId: string | null;
  currency: string | null;
  currencySymbol: string | null;
  date: string;
  merchant: string | null;
  description: string | null;
  hasReceipt: boolean;
  receiptUrl: string | null;
  /** Lowercase display status ("pending" | "approved" | "rejected" | "reimbursed"). */
  status: string;
  project: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(e: ExpenseWithRelations): ExpenseRow {
  return {
    id: e.id,
    employeeId: e.employeeId,
    employeeName: `${e.employee.firstName} ${e.employee.lastName}`.trim(),
    departmentId: e.employee.departmentId,
    categoryId: e.categoryId,
    category: e.category.name,
    categoryCode: e.category.code,
    amount: e.amount / 100,
    currencyId: e.currencyId,
    currency: e.currency?.code ?? null,
    currencySymbol: e.currency?.symbol ?? null,
    date: e.date.toISOString(),
    merchant: e.merchant,
    description: e.description,
    hasReceipt: e.hasReceipt,
    receiptUrl: e.receiptUrl,
    status: e.status.toLowerCase(),
    project: e.project,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
    deletedAt: e.deletedAt?.toISOString() ?? null,
  };
}

export interface ExpenseListFilters {
  employeeId?: string;
  status?: string;
  categoryId?: string;
}

export interface ExpenseViewer {
  employeeId: string | null;
  departmentId: string | null;
  scope: PermissionScope;
}

export interface CreateExpenseInput {
  employeeId?: string;
  categoryId: string;
  /** Major currency units (e.g. dollars) — converted to cents for storage. */
  amount: number;
  currencyId?: string;
  date: string;
  merchant?: string;
  description?: string;
  hasReceipt?: boolean;
  receiptUrl?: string;
  project?: string;
}

function normalizeStatus(input: unknown): ExpenseStatus | undefined {
  if (typeof input !== 'string') return undefined;
  const upper = input.trim().toUpperCase();
  return (['PENDING', 'APPROVED', 'REJECTED', 'REIMBURSED'] as const).includes(upper as ExpenseStatus)
    ? (upper as ExpenseStatus)
    : undefined;
}

function scopeWhere(viewer: ExpenseViewer): Prisma.ExpenseWhereInput {
  if (viewer.scope === 'own') return { employeeId: viewer.employeeId ?? '__none__' };
  if (viewer.scope === 'team') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { managerId: viewer.employeeId ?? '__none__' }] } };
  }
  if (viewer.scope === 'department') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { departmentId: viewer.departmentId ?? '__none__' }] } };
  }
  return {};
}

/** A claim is for money already spent. */
async function assertNotFuture(date: string, workspaceId: string, db: PrismaClient): Promise<void> {
  const spentOn = new Date(date);
  if (Number.isNaN(spentOn.getTime())) throw new Error('Date must be a valid date');
  const endOfToday = calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db)).getTime() + 86_400_000;
  if (spentOn.getTime() >= endOfToday) throw new Error('Expense date cannot be in the future');
}

export class ExpenseService {
  async list(filters: ExpenseListFilters, viewer: ExpenseViewer, workspaceId: string, db: PrismaClient): Promise<ExpenseRow[]> {
    // Scope goes in AND, not spread onto `where` — spreading put it on the same
    // `employeeId` key that the caller-supplied filter below then overwrote.
    const where: Prisma.ExpenseWhereInput = {
      workspaceId,
      deletedAt: null,
      AND: [scopeWhere(viewer)],
    };
    if (filters.employeeId) where.employeeId = filters.employeeId;
    if (filters.categoryId) where.categoryId = filters.categoryId;
    const status = normalizeStatus(filters.status);
    if (status) where.status = status;

    const rows = await db.expense.findMany({
      where,
      include: EXPENSE_INCLUDE,
      orderBy: { date: 'desc' },
      take: 500,
    });
    return rows.map(toRow);
  }

  async getById(id: string, viewer: ExpenseViewer, workspaceId: string, db: PrismaClient): Promise<ExpenseRow | null> {
    // Scope enforced in the query, so team/department viewers are bounded too.
    const e = await db.expense.findFirst({
      where: { id, workspaceId, deletedAt: null, AND: [scopeWhere(viewer)] },
      include: EXPENSE_INCLUDE,
    });
    if (!e) return null;
    return toRow(e);
  }

  async create(input: CreateExpenseInput, actingEmployeeId: string, workspaceId: string, db: PrismaClient): Promise<ExpenseRow> {
    const employeeId = input.employeeId ?? actingEmployeeId;
    if (!employeeId) throw new Error('Employee is required');
    if (!input.categoryId) throw new Error('Category is required');
    const numAmount = Number(input.amount);
    if (isNaN(numAmount) || numAmount <= 0) throw new Error('Amount must be greater than zero');
    if (!input.date) throw new Error('Date is required');
    await assertNotFuture(input.date, workspaceId, db);

    const category = await db.expenseCategory.findFirst({ where: { id: input.categoryId, deletedAt: null } });
    if (!category) throw new Error('Expense category not found');

    let resolvedCurrencyId: string | null = null;
    if (input.currencyId) {
      const foundCurrency = await db.currency.findFirst({
        where: {
          deletedAt: null,
          OR: [{ id: input.currencyId }, { code: input.currencyId.trim().toUpperCase() }],
        },
      });
      if (foundCurrency) {
        resolvedCurrencyId = foundCurrency.id;
      }
    }

    if (!resolvedCurrencyId) {
      const defaultCurrency =
        (await db.currency.findFirst({ where: { isBase: true, deletedAt: null } })) ||
        (await db.currency.findFirst({ where: { isEnabled: true, deletedAt: null } })) ||
        (await db.currency.findFirst({ where: { deletedAt: null } }));
      resolvedCurrencyId = defaultCurrency?.id ?? null;
    }

    const expense = await db.expense.create({
      data: {
        workspaceId,
        employeeId,
        categoryId: input.categoryId,
        amount: Math.round(numAmount * 100),
        currencyId: resolvedCurrencyId,
        date: new Date(input.date),
        merchant: input.merchant,
        description: input.description,
        hasReceipt: Boolean(input.hasReceipt || input.receiptUrl),
        receiptUrl: input.receiptUrl,
        project: input.project,
        status: 'PENDING',
      },
      include: EXPENSE_INCLUDE,
    });
    void notificationService.requestWaiting({
      employeeId,
      filedById: actingEmployeeId,
      module: 'expense',
      title: 'Expense claim pending your approval',
      summary: `${claimLabel(expense)}.`,
      category: 'expense',
      actionUrl: '/expenses',
    }, db);
    return toRow(expense);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<ExpenseRow> {
    const existing = await db.expense.findFirst({ where: { id, workspaceId }, select: { id: true, status: true } });
    if (!existing) throw new Error('Expense not found');

    if ('status' in patch) {
      throw new Error('Status transitions must use dedicated approval endpoints (/approve, /reject, /reimburse)');
    }

    if (existing.status !== 'PENDING') throw new Error('Only pending expenses can be edited');

    const data: Prisma.ExpenseUpdateInput = {};
    if (typeof patch.categoryId === 'string') data.category = { connect: { id: patch.categoryId } };
    if (patch.amount !== undefined) {
      const num = Number(patch.amount);
      if (isNaN(num) || num <= 0) throw new Error('Amount must be greater than zero');
      data.amount = Math.round(num * 100);
    }
    if (typeof patch.currencyId === 'string' || typeof patch.currency === 'string') {
      const curVal = String(patch.currencyId || patch.currency);
      const foundCurrency = await db.currency.findFirst({
        where: {
          deletedAt: null,
          OR: [{ id: curVal }, { code: curVal.trim().toUpperCase() }],
        },
      });
      if (foundCurrency) {
        data.currency = { connect: { id: foundCurrency.id } };
      }
    }
    if (typeof patch.date === 'string') {
      await assertNotFuture(patch.date, workspaceId, db);
      data.date = new Date(patch.date);
    }
    if (typeof patch.merchant === 'string') data.merchant = patch.merchant;
    if (typeof patch.description === 'string') data.description = patch.description;
    if (typeof patch.hasReceipt === 'boolean') data.hasReceipt = patch.hasReceipt;
    if (typeof patch.receiptUrl === 'string') {
      data.receiptUrl = patch.receiptUrl;
      data.hasReceipt = true;
    }
    if (typeof patch.project === 'string') data.project = patch.project;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const expense = await db.expense.update({ where: { id }, data, include: EXPENSE_INCLUDE });
    return toRow(expense);
  }

  async transitionStatus(id: string, current: ExpenseStatus, next: ExpenseStatus, db: PrismaClient): Promise<ExpenseRow> {
    if (current === next) {
      const unchanged = await db.expense.update({ where: { id }, data: {}, include: EXPENSE_INCLUDE });
      return toRow(unchanged);
    }
    if (!VALID_TRANSITIONS[current].includes(next)) {
      throw new Error(`Cannot transition expense from ${current} to ${next}`);
    }
    const expense = await db.expense.update({ where: { id }, data: { status: next }, include: EXPENSE_INCLUDE });
    const outcome = next.toLowerCase();
    void notificationService.requestDecided({
      employeeId: expense.employeeId,
      title: `Expense claim ${outcome}`,
      message: `Your ${claimLabel(expense)} was ${outcome}.`,
      good: next !== 'REJECTED',
      category: 'expense',
      actionUrl: '/expenses',
    }, db);
    return toRow(expense);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.expense.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Expense not found');
    await db.expense.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.expense.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.expense.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  /** Category/status/total spend breakdown, scoped like list(). */
  async analytics(viewer: ExpenseViewer, workspaceId: string, db: PrismaClient) {
    const where: Prisma.ExpenseWhereInput = { workspaceId, deletedAt: null, ...scopeWhere(viewer) };

    const [byCategory, byStatus, total] = await Promise.all([
      db.expense.groupBy({ by: ['categoryId'], where, _sum: { amount: true }, _count: { _all: true } }),
      db.expense.groupBy({ by: ['status'], where, _count: { _all: true } }),
      db.expense.aggregate({ where, _sum: { amount: true }, _count: { _all: true } }),
    ]);

    const categoryIds = byCategory.map((c) => c.categoryId);
    const categories = await db.expenseCategory.findMany({ where: { id: { in: categoryIds } }, select: { id: true, name: true } });
    const categoryNames = new Map(categories.map((c) => [c.id, c.name]));

    return {
      totalSpend: (total._sum.amount ?? 0) / 100,
      totalCount: total._count._all,
      categorySpend: byCategory.map((c) => ({
        categoryId: c.categoryId,
        category: categoryNames.get(c.categoryId) ?? 'Unknown',
        amount: (c._sum.amount ?? 0) / 100,
        count: c._count._all,
      })),
      statusBreakdown: byStatus.map((s) => ({ status: s.status.toLowerCase(), count: s._count._all })),
    };
  }
}

export const expenseService = new ExpenseService();
