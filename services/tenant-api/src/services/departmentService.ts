import { REAL_DEPARTMENT, REAL_STAFF } from '../utils/placeholderOwner';
import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Department service — enterprise (workspace-scoped) schema.
   Workspace master data: org units employees are assigned to.
──────────────────────────────────────────────────────────────────── */

const DEPARTMENT_INCLUDE = {
  head: { select: { id: true, firstName: true, lastName: true } },
  parent: { select: { id: true, name: true } },
  _count: { select: { employees: { where: { deletedAt: null, ...REAL_STAFF } } } },
} satisfies Prisma.DepartmentInclude;

type DepartmentWithRelations = Prisma.DepartmentGetPayload<{ include: typeof DEPARTMENT_INCLUDE }>;

export interface DepartmentRow {
  id: string;
  name: string;
  description: string | null;
  headEmployeeId: string | null;
  head: string | null;
  parentId: string | null;
  parent: string | null;
  employeeCount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toDepartmentRow(d: DepartmentWithRelations): DepartmentRow {
  return {
    id: d.id,
    name: d.name,
    description: d.description,
    headEmployeeId: d.headEmployeeId,
    head: d.head ? `${d.head.firstName} ${d.head.lastName}`.trim() : null,
    parentId: d.parentId,
    parent: d.parent?.name ?? null,
    employeeCount: d._count.employees,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
    deletedAt: d.deletedAt?.toISOString() ?? null,
  };
}

export interface DepartmentListFilters {
  search?: string;
}

export interface CreateDepartmentInput {
  name: string;
  description?: string;
  headEmployeeId?: string;
  parentId?: string;
}

export class DepartmentService {
  async list(filters: DepartmentListFilters, workspaceId: string, db: PrismaClient): Promise<DepartmentRow[]> {
    const where: Prisma.DepartmentWhereInput = { workspaceId, deletedAt: null, ...REAL_DEPARTMENT };
    if (filters.search?.trim()) {
      const q = filters.search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ];
    }
    const departments = await db.department.findMany({
      where,
      include: DEPARTMENT_INCLUDE,
      orderBy: { name: 'asc' },
    });
    return departments.map(toDepartmentRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<DepartmentRow | null> {
    const d = await db.department.findFirst({
      where: { id, workspaceId, deletedAt: null },
      include: DEPARTMENT_INCLUDE,
    });
    return d ? toDepartmentRow(d) : null;
  }

  private async resolveHead(workspaceId: string, headEmployeeId: string | undefined, db: PrismaClient): Promise<string | null> {
    if (!headEmployeeId) return null;
    const emp = await db.employee.findFirst({ where: { id: headEmployeeId, workspaceId, deletedAt: null }, select: { id: true } });
    return emp?.id ?? null;
  }

  private async resolveParent(
    workspaceId: string,
    parentId: string | undefined,
    selfId: string | undefined,
    db: PrismaClient,
  ): Promise<string | null> {
    if (!parentId || parentId === selfId) return null;
    const parent = await db.department.findFirst({ where: { id: parentId, workspaceId, deletedAt: null }, select: { id: true } });
    return parent?.id ?? null;
  }

  async create(input: CreateDepartmentInput, workspaceId: string, db: PrismaClient): Promise<DepartmentRow> {
    if (!input.name?.trim()) throw new Error('Department name is required');

    const existing = await db.department.findFirst({
      where: { workspaceId, name: { equals: input.name.trim(), mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (existing) throw new Error('A department with this name already exists');

    const [headEmployeeId, parentId] = await Promise.all([
      this.resolveHead(workspaceId, input.headEmployeeId, db),
      this.resolveParent(workspaceId, input.parentId, undefined, db),
    ]);

    const department = await db.department.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        description: input.description,
        headEmployeeId,
        parentId,
      },
      include: DEPARTMENT_INCLUDE,
    });
    return toDepartmentRow(department);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<DepartmentRow> {
    const existing = await db.department.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Department not found');

    const data: Prisma.DepartmentUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) {
      const nameConflict = await db.department.findFirst({
        where: { workspaceId, name: { equals: patch.name.trim(), mode: 'insensitive' }, deletedAt: null, id: { not: id } },
        select: { id: true },
      });
      if (nameConflict) throw new Error('A department with this name already exists');
      data.name = patch.name.trim();
    }
    if (patch.description !== undefined) data.description = patch.description as string | null;
    if (patch.headEmployeeId !== undefined) {
      const headEmployeeId = await this.resolveHead(workspaceId, patch.headEmployeeId as string | undefined, db);
      data.head = headEmployeeId ? { connect: { id: headEmployeeId } } : { disconnect: true };
    }
    if (patch.parentId !== undefined) {
      const parentId = await this.resolveParent(workspaceId, patch.parentId as string | undefined, id, db);
      data.parent = parentId ? { connect: { id: parentId } } : { disconnect: true };
    }
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const department = await db.department.update({ where: { id }, data, include: DEPARTMENT_INCLUDE });
    return toDepartmentRow(department);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.department.findFirst({
      where: { id, workspaceId, deletedAt: null },
      select: { id: true, _count: { select: { employees: { where: { deletedAt: null } } } } },
    });
    if (!existing) throw new Error('Department not found');
    if (existing._count.employees > 0) {
      throw Object.assign(new Error('Cannot delete a department with active employees — reassign them first'), { statusCode: 409 });
    }
    await db.department.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.department.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.department.updateMany({
      where: { id: { in: ids }, workspaceId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
    return res.count;
  }
}

export const departmentService = new DepartmentService();
