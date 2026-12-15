import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Tax scheme service — progressive bracket tables linked from
   PROGRESSIVE-calc PayrollComponents (e.g. income tax).
──────────────────────────────────────────────────────────────────── */

const SCHEME_INCLUDE = { brackets: { orderBy: { lowerBound: 'asc' as const } } } satisfies Prisma.TaxSchemeInclude;
type SchemeWithBrackets = Prisma.TaxSchemeGetPayload<{ include: typeof SCHEME_INCLUDE }>;

/** Bracket fields are cents internally (matches the payroll engine's math);
 *  API request/response bodies use major currency units (e.g. dollars) — see
 *  toRow()/create()/setBrackets() for the conversion boundary. */
export interface TaxBracketRow {
  id: string;
  lowerBound: number;
  upperBound: number | null;
  ratePercent: number;
  exemption: number;
}

export interface TaxSchemeRow {
  id: string;
  workspaceId: string | null;
  name: string;
  description: string | null;
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  brackets: TaxBracketRow[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(s: SchemeWithBrackets): TaxSchemeRow {
  return {
    id: s.id,
    workspaceId: s.workspaceId,
    name: s.name,
    description: s.description,
    isActive: s.isActive,
    effectiveFrom: s.effectiveFrom.toISOString(),
    effectiveTo: s.effectiveTo?.toISOString() ?? null,
    brackets: s.brackets.map((b) => ({
      id: b.id,
      lowerBound: b.lowerBound / 100,
      upperBound: b.upperBound != null ? b.upperBound / 100 : null,
      ratePercent: Number(b.ratePercent),
      exemption: b.exemption / 100,
    })),
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    deletedAt: s.deletedAt?.toISOString() ?? null,
  };
}

/** Bounds/exemption are major currency units (e.g. dollars) — converted to
 *  cents for storage. */
export interface BracketInput {
  lowerBound: number;
  upperBound?: number | null;
  ratePercent: number;
  exemption?: number;
}

export interface CreateTaxSchemeInput {
  name: string;
  description?: string;
  brackets?: BracketInput[];
}

export class TaxSchemeService {
  async list(workspaceId: string, db: PrismaClient): Promise<TaxSchemeRow[]> {
    const rows = await db.taxScheme.findMany({
      where: { OR: [{ workspaceId }, { workspaceId: null }], deletedAt: null },
      include: SCHEME_INCLUDE,
      orderBy: { name: 'asc' },
    });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<TaxSchemeRow | null> {
    const s = await db.taxScheme.findFirst({ where: { id, deletedAt: null, OR: [{ workspaceId }, { workspaceId: null }] }, include: SCHEME_INCLUDE });
    return s ? toRow(s) : null;
  }

  async create(input: CreateTaxSchemeInput, workspaceId: string, db: PrismaClient): Promise<TaxSchemeRow> {
    if (!input.name?.trim()) throw new Error('Scheme name is required');
    this.validateBrackets(input.brackets ?? []);

    const scheme = await db.taxScheme.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        description: input.description,
        brackets: input.brackets?.length
          ? { create: input.brackets.map((b) => ({
              lowerBound: Math.round(b.lowerBound * 100),
              upperBound: b.upperBound != null ? Math.round(b.upperBound * 100) : null,
              ratePercent: b.ratePercent,
              exemption: b.exemption !== undefined ? Math.round(b.exemption * 100) : 0,
            })) }
          : undefined,
      },
      include: SCHEME_INCLUDE,
    });
    return toRow(scheme);
  }

  async update(id: string, workspaceId: string, patch: Record<string, unknown>, db: PrismaClient): Promise<TaxSchemeRow> {
    const existing = await db.taxScheme.findFirst({ where: { id, OR: [{ workspaceId }, { workspaceId: null }] }, select: { id: true } });
    if (!existing) throw new Error('Tax scheme not found');

    const data: Prisma.TaxSchemeUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (typeof patch.description === 'string') data.description = patch.description;
    if (typeof patch.isActive === 'boolean') data.isActive = patch.isActive;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const scheme = await db.taxScheme.update({ where: { id }, data, include: SCHEME_INCLUDE });
    return toRow(scheme);
  }

  private validateBrackets(brackets: BracketInput[]): void {
    for (const b of brackets) {
      if (b.upperBound != null && b.upperBound <= b.lowerBound) {
        throw new Error('Each bracket must end above where it starts');
      }
      if (b.ratePercent < 0 || b.ratePercent > 100) throw new Error("Each bracket's rate must be from 0 to 100%");
    }
    // An overlap would tax the same income twice and a gap would leave some of it untaxed.
    const ordered = [...brackets].sort((x, y) => x.lowerBound - y.lowerBound);
    if (ordered.some((b, i) => i > 0 && ordered[i - 1]?.upperBound !== b.lowerBound)) {
      throw new Error('Each bracket must start where the one before it ends');
    }
  }

  /** Replace the full bracket set for a scheme. */
  async setBrackets(schemeId: string, workspaceId: string, brackets: BracketInput[], db: PrismaClient): Promise<TaxSchemeRow> {
    const existing = await db.taxScheme.findFirst({ where: { id: schemeId, OR: [{ workspaceId }, { workspaceId: null }] }, select: { id: true } });
    if (!existing) throw new Error('Tax scheme not found');
    this.validateBrackets(brackets);

    await db.$transaction([
      db.taxBracket.deleteMany({ where: { schemeId } }),
      db.taxBracket.createMany({
        data: brackets.map((b) => ({
          schemeId,
          lowerBound: Math.round(b.lowerBound * 100),
          upperBound: b.upperBound != null ? Math.round(b.upperBound * 100) : null,
          ratePercent: b.ratePercent,
          exemption: b.exemption !== undefined ? Math.round(b.exemption * 100) : 0,
        })),
      }),
    ]);

    const scheme = await db.taxScheme.findFirstOrThrow({ where: { id: schemeId, OR: [{ workspaceId }, { workspaceId: null }] }, include: SCHEME_INCLUDE });
    return toRow(scheme);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.taxScheme.findFirst({ where: { id, deletedAt: null, OR: [{ workspaceId }, { workspaceId: null }] }, select: { id: true } });
    if (!existing) throw new Error('Tax scheme not found');
    await db.taxScheme.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  /** Resolve the tax owed on `annualTaxableIncome` (cents) through the bracket
   *  ladder. Brackets are independent marginal slices, so order doesn't matter.
   *
   *  `exemption` is a flat deduction belonging to the slab the income lands in.
   *  Slabs fully below the income are consumed at their whole width — applying
   *  their exemption too would discount the same allowance once per slab. */
  calculateTax(brackets: TaxBracketRow[], annualTaxableIncome: number): number {
    let tax = 0;
    for (const b of brackets) {
      if (annualTaxableIncome <= b.lowerBound) continue;
      const upper = b.upperBound ?? Infinity;
      const slice = Math.min(annualTaxableIncome, upper) - b.lowerBound;
      const incomeLandsInThisSlab = annualTaxableIncome <= upper;
      const taxableInBracket = incomeLandsInThisSlab ? slice - b.exemption : slice;
      if (taxableInBracket > 0) tax += taxableInBracket * (b.ratePercent / 100);
    }
    return Math.max(0, Math.round(tax));
  }
}

export const taxSchemeService = new TaxSchemeService();
