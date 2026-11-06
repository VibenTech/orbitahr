import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { invalidateEffectivePermissions } from '../utils/effectivePermissions';
import {
  fromPermissionRow,
  toPermissionCreateData,
  validatePermissionInput,
  type PermissionInput,
} from './rbacShared';

/* ────────────────────────────────────────────────────────────────────
   Position service — org-wide master data (job titles), orthogonal to
   security roles. Not workspace-scoped.
──────────────────────────────────────────────────────────────────── */

export interface PositionRow {
  id: string;
  name: string;
  description: string | null;
  employeeCount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

type PositionWithCount = Prisma.PositionGetPayload<{ include: { _count: { select: { employees: true } } } }>;

function toPositionRow(p: PositionWithCount): PositionRow {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    employeeCount: p._count.employees,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    deletedAt: p.deletedAt?.toISOString() ?? null,
  };
}

export interface PositionListFilters {
  search?: string;
}

export interface CreatePositionInput {
  name: string;
  description?: string;
}

export class PositionService {
  async list(filters: PositionListFilters, db: PrismaClient): Promise<PositionRow[]> {
    const where: Prisma.PositionWhereInput = { deletedAt: null };
    if (filters.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }
    const positions = await db.position.findMany({
      where,
      include: { _count: { select: { employees: true } } },
      orderBy: { name: 'asc' },
    });
    return positions.map(toPositionRow);
  }

  async getById(id: string, db: PrismaClient): Promise<PositionRow | null> {
    const p = await db.position.findFirst({
      where: { id, deletedAt: null },
      include: { _count: { select: { employees: true } } },
    });
    return p ? toPositionRow(p) : null;
  }

  async create(input: CreatePositionInput, db: PrismaClient): Promise<PositionRow> {
    if (!input.name?.trim()) throw new Error('Position name is required');
    const existing = await db.position.findFirst({
      where: { name: { equals: input.name.trim(), mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (existing) throw new Error('A position with this name already exists');

    const position = await db.position.create({
      data: { name: input.name.trim(), description: input.description },
      include: { _count: { select: { employees: true } } },
    });
    return toPositionRow(position);
  }

  async update(id: string, patch: Record<string, unknown>, db: PrismaClient): Promise<PositionRow> {
    const existing = await db.position.findFirst({ where: { id }, select: { id: true } });
    if (!existing) throw new Error('Position not found');

    const data: Prisma.PositionUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) {
      const nameConflict = await db.position.findFirst({
        where: { name: { equals: patch.name.trim(), mode: 'insensitive' }, deletedAt: null, id: { not: id } },
        select: { id: true },
      });
      if (nameConflict) throw new Error('A position with this name already exists');
      data.name = patch.name.trim();
    }
    if (patch.description !== undefined) data.description = patch.description as string | null;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const position = await db.position.update({ where: { id }, data, include: { _count: { select: { employees: true } } } });
    return toPositionRow(position);
  }

  async softDelete(id: string, db: PrismaClient): Promise<void> {
    const existing = await db.position.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, _count: { select: { employees: true } } },
    });
    if (!existing) throw new Error('Position not found');
    if (existing._count.employees > 0) {
      throw Object.assign(new Error('Cannot delete a position with assigned employees — reassign them first'), { statusCode: 409 });
    }
    await db.position.update({ where: { id }, data: { deletedAt: new Date() } });
    // A position carries a permission baseline that stacks onto role grants, so
    // deleting it changes what its holders can do — drop the cached results.
    await invalidateEffectivePermissions(db);
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.position.updateMany({ where: { id: { in: ids } }, data: { deletedAt: null } });
      await invalidateEffectivePermissions(db);
      return res.count;
    }
    const res = await db.position.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { deletedAt: new Date() } });
    await invalidateEffectivePermissions(db);
    return res.count;
  }

  async getPermissions(id: string, db: PrismaClient): Promise<PermissionInput[]> {
    const position = await db.position.findFirst({
      where: { id, deletedAt: null },
      select: { permissions: { select: { module: true, action: true, scope: true, fieldMode: true, fieldList: true } } },
    });
    if (!position) throw new Error('Position not found');
    return position.permissions.map(fromPermissionRow);
  }

  async setPermissions(id: string, permissions: PermissionInput[], db: PrismaClient): Promise<PermissionInput[]> {
    const existing = await db.position.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Position not found');
    permissions.forEach(validatePermissionInput);

    await db.$transaction([
      db.positionPermission.deleteMany({ where: { positionId: id } }),
      db.positionPermission.createMany({
        data: permissions.map((p) => ({ positionId: id, ...toPermissionCreateData(p) })),
      }),
    ]);
    await invalidateEffectivePermissions(db);
    return this.getPermissions(id, db);
  }
}

export const positionService = new PositionService();
