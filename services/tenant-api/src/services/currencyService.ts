import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Currency service — tenant-global master data (not workspace-scoped).
──────────────────────────────────────────────────────────────────── */

export interface CurrencyRow {
  id: string;
  code: string;
  name: string;
  symbol: string;
  exchangeRate: number;
  isBase: boolean;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

type CurrencyModel = Prisma.CurrencyGetPayload<Record<string, never>>;

function toCurrencyRow(c: CurrencyModel): CurrencyRow {
  return {
    id: c.id,
    code: c.code,
    name: c.name,
    symbol: c.symbol,
    exchangeRate: Number(c.exchangeRate),
    isBase: c.isBase,
    isEnabled: c.isEnabled,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    deletedAt: c.deletedAt?.toISOString() ?? null,
  };
}

export interface CreateCurrencyInput {
  code: string;
  name: string;
  symbol?: string;
  exchangeRate?: number;
  isEnabled?: boolean;
}

export class CurrencyService {
  async list(db: PrismaClient): Promise<CurrencyRow[]> {
    const currencies = await db.currency.findMany({
      where: { deletedAt: null },
      orderBy: [{ isBase: 'desc' }, { code: 'asc' }],
    });
    return currencies.map(toCurrencyRow);
  }

  async getById(id: string, db: PrismaClient): Promise<CurrencyRow | null> {
    const c = await db.currency.findFirst({ where: { id, deletedAt: null } });
    return c ? toCurrencyRow(c) : null;
  }

  async create(input: CreateCurrencyInput, db: PrismaClient): Promise<CurrencyRow> {
    if (!input.code?.trim()) throw new Error('Currency code is required');
    if (!input.name?.trim()) throw new Error('Currency name is required');
    const existing = await db.currency.findUnique({ where: { code: input.code.trim().toUpperCase() } });
    if (existing) throw new Error('A currency with this code already exists');

    const currency = await db.currency.create({
      data: {
        code: input.code.trim().toUpperCase(),
        name: input.name.trim(),
        symbol: input.symbol ?? '$',
        exchangeRate: input.exchangeRate ?? 1,
        // Admin explicitly adding a currency implies wanting it available immediately —
        // unlike seeded catalog rows, which default to disabled until opted into.
        isEnabled: input.isEnabled ?? true,
      },
    });
    return toCurrencyRow(currency);
  }

  async update(id: string, patch: Record<string, unknown>, db: PrismaClient): Promise<CurrencyRow> {
    const existing = await db.currency.findFirst({ where: { id }, select: { id: true } });
    if (!existing) throw new Error('Currency not found');

    const data: Prisma.CurrencyUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (typeof patch.symbol === 'string' && patch.symbol.trim()) data.symbol = patch.symbol.trim();
    if (patch.exchangeRate !== undefined) data.exchangeRate = Number(patch.exchangeRate);
    if (typeof patch.isEnabled === 'boolean') data.isEnabled = patch.isEnabled;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    // Setting a currency as the tenant base swaps the flag off every other row.
    if (patch.isBase === true) {
      const [, updated] = await db.$transaction([
        db.currency.updateMany({ where: { isBase: true, id: { not: id } }, data: { isBase: false } }),
        db.currency.update({ where: { id }, data: { ...data, isBase: true } }),
      ]);
      return toCurrencyRow(updated);
    }

    const currency = await db.currency.update({ where: { id }, data });
    return toCurrencyRow(currency);
  }

  async softDelete(id: string, db: PrismaClient): Promise<void> {
    const existing = await db.currency.findFirst({ where: { id, deletedAt: null }, select: { id: true, isBase: true } });
    if (!existing) throw new Error('Currency not found');
    if (existing.isBase) throw new Error('Cannot delete the base currency — set another currency as base first');
    await db.currency.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(
    ids: string[],
    action: 'delete' | 'archive' | 'restore' | 'enable' | 'disable',
    db: PrismaClient,
  ): Promise<number> {
    if (action === 'restore') {
      const res = await db.currency.updateMany({ where: { id: { in: ids } }, data: { deletedAt: null } });
      return res.count;
    }
    if (action === 'enable') {
      const res = await db.currency.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { isEnabled: true } });
      return res.count;
    }
    if (action === 'disable') {
      // Never disable the base currency via bulk action — same guard as delete.
      const res = await db.currency.updateMany({
        where: { id: { in: ids }, deletedAt: null, isBase: false },
        data: { isEnabled: false },
      });
      return res.count;
    }
    const res = await db.currency.updateMany({
      where: { id: { in: ids }, deletedAt: null, isBase: false },
      data: { deletedAt: new Date() },
    });
    return res.count;
  }
}

export const currencyService = new CurrencyService();
