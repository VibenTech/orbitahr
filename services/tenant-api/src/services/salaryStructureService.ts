import { assertPayFigures } from './payrollComponentService';
import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Salary structure service — named component templates ("Basic 60%,
   HRA 24%, Transport $220 fixed") assembled from PayrollComponents.
──────────────────────────────────────────────────────────────────── */

const STRUCTURE_INCLUDE = {
  components: {
    include: { component: { select: { id: true, code: true, name: true, type: true, calcType: true } } },
    orderBy: { sortOrder: 'asc' as const },
  },
} satisfies Prisma.SalaryStructureInclude;

type StructureWithComponents = Prisma.SalaryStructureGetPayload<{ include: typeof STRUCTURE_INCLUDE }>;

export interface SalaryStructureComponentRow {
  id: string;
  componentId: string;
  componentCode: string;
  componentName: string;
  componentType: string;
  calcType: string | null;
  /** Major currency units (e.g. dollars) — meaningful when calcType is FIXED. */
  amount: number | null;
  percentOfBase: number | null;
  formula: string | null;
  sortOrder: number;
}

export interface SalaryStructureRow {
  id: string;
  workspaceId: string | null;
  name: string;
  description: string | null;
  isActive: boolean;
  components: SalaryStructureComponentRow[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(s: StructureWithComponents): SalaryStructureRow {
  return {
    id: s.id,
    workspaceId: s.workspaceId,
    name: s.name,
    description: s.description,
    isActive: s.isActive,
    components: s.components.map((c) => ({
      id: c.id,
      componentId: c.componentId,
      componentCode: c.component.code,
      componentName: c.component.name,
      componentType: c.component.type,
      calcType: c.calcType,
      amount: c.amount !== null ? c.amount / 100 : null,
      percentOfBase: c.percentOfBase !== null ? Number(c.percentOfBase) : null,
      formula: c.formula,
      sortOrder: c.sortOrder,
    })),
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    deletedAt: s.deletedAt?.toISOString() ?? null,
  };
}

export interface StructureComponentInput {
  componentId: string;
  /** Major currency units (e.g. dollars) — converted to cents for storage. */
  amount?: number;
  percentOfBase?: number;
  formula?: string;
  sortOrder?: number;
}

export interface CreateSalaryStructureInput {
  name: string;
  description?: string;
  components?: StructureComponentInput[];
}

export class SalaryStructureService {
  async list(workspaceId: string, db: PrismaClient): Promise<SalaryStructureRow[]> {
    const rows = await db.salaryStructure.findMany({
      where: { OR: [{ workspaceId }, { workspaceId: null }], deletedAt: null },
      include: STRUCTURE_INCLUDE,
      orderBy: { name: 'asc' },
    });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<SalaryStructureRow | null> {
    const s = await db.salaryStructure.findFirst({ where: { id, deletedAt: null, OR: [{ workspaceId }, { workspaceId: null }] }, include: STRUCTURE_INCLUDE });
    return s ? toRow(s) : null;
  }

  async create(input: CreateSalaryStructureInput, workspaceId: string, db: PrismaClient): Promise<SalaryStructureRow> {
    if (!input.name?.trim()) throw new Error('Structure name is required');
    input.components?.forEach((c) => assertPayFigures(c.amount, c.percentOfBase));

    const structure = await db.salaryStructure.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        description: input.description,
        components: input.components?.length
          ? {
              create: input.components.map((c, i) => ({
                componentId: c.componentId,
                amount: c.amount !== undefined ? Math.round(c.amount * 100) : undefined,
                percentOfBase: c.percentOfBase,
                formula: c.formula,
                sortOrder: c.sortOrder ?? i,
              })),
            }
          : undefined,
      },
      include: STRUCTURE_INCLUDE,
    });
    return toRow(structure);
  }

  async update(id: string, workspaceId: string, patch: Record<string, unknown>, db: PrismaClient): Promise<SalaryStructureRow> {
    const existing = await db.salaryStructure.findFirst({ where: { id, OR: [{ workspaceId }, { workspaceId: null }] }, select: { id: true } });
    if (!existing) throw new Error('Salary structure not found');

    const data: Prisma.SalaryStructureUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (typeof patch.description === 'string') data.description = patch.description;
    if (typeof patch.isActive === 'boolean') data.isActive = patch.isActive;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const structure = await db.salaryStructure.update({ where: { id }, data, include: STRUCTURE_INCLUDE });
    return toRow(structure);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.salaryStructure.findFirst({ where: { id, deletedAt: null, OR: [{ workspaceId }, { workspaceId: null }] }, select: { id: true } });
    if (!existing) throw new Error('Salary structure not found');
    await db.salaryStructure.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  /** Replace the full component set for a structure. */
  async setComponents(structureId: string, workspaceId: string, components: StructureComponentInput[], db: PrismaClient): Promise<SalaryStructureRow> {
    const existing = await db.salaryStructure.findFirst({ where: { id: structureId, OR: [{ workspaceId }, { workspaceId: null }] }, select: { id: true } });
    if (!existing) throw new Error('Salary structure not found');
    components.forEach((c) => assertPayFigures(c.amount, c.percentOfBase));

    await db.$transaction([
      db.salaryStructureComponent.deleteMany({ where: { structureId } }),
      db.salaryStructureComponent.createMany({
        data: components.map((c, i) => ({
          structureId,
          componentId: c.componentId,
          amount: c.amount !== undefined ? Math.round(c.amount * 100) : undefined,
          percentOfBase: c.percentOfBase,
          formula: c.formula,
          sortOrder: c.sortOrder ?? i,
        })),
      }),
    ]);

    const structure = await db.salaryStructure.findFirstOrThrow({ where: { id: structureId, OR: [{ workspaceId }, { workspaceId: null }] }, include: STRUCTURE_INCLUDE });
    return toRow(structure);
  }
}

export const salaryStructureService = new SalaryStructureService();
