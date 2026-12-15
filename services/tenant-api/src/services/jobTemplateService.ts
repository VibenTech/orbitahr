import { assertSalaryRange } from './jobService';
import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   JobTemplate service — reusable job-posting templates. "Use template"
   (apply) creates a real Job from the template's fields.
──────────────────────────────────────────────────────────────────── */

const TEMPLATE_INCLUDE = {
  department: { select: { name: true } },
} satisfies Prisma.JobTemplateInclude;

type TemplateWithDept = Prisma.JobTemplateGetPayload<{ include: typeof TEMPLATE_INCLUDE }>;

export interface JobTemplateRow {
  id: string;
  title: string;
  departmentId: string | null;
  department: string | null;
  employmentType: string;
  level: string;
  seniority: string;
  location: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  skills: string[];
  description: string | null;
  isRemote: boolean;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

const LEVEL_LABEL: Record<string, string> = {
  ENTRY: 'Entry',
  MID: 'Mid',
  SENIOR: 'Senior',
  LEAD: 'Lead',
  MANAGER: 'Manager',
};

function sanitizeSkills(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input.filter((s): s is string => typeof s === 'string');
}

function normalizeType(v: unknown): 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | undefined {
  if (typeof v !== 'string') return undefined;
  const up = v.toUpperCase().replace('-', '_');
  return ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'].includes(up) ? (up as any) : undefined;
}

function normalizeLevel(v: unknown): 'ENTRY' | 'MID' | 'SENIOR' | 'LEAD' | 'MANAGER' | undefined {
  if (typeof v !== 'string') return undefined;
  const up = v.toUpperCase();
  return ['ENTRY', 'MID', 'SENIOR', 'LEAD', 'MANAGER'].includes(up) ? (up as any) : undefined;
}

function toRow(t: TemplateWithDept): JobTemplateRow {
  return {
    id: t.id,
    title: t.title,
    departmentId: t.departmentId,
    department: t.department?.name ?? null,
    employmentType: t.employmentType,
    level: t.level,
    seniority: LEVEL_LABEL[t.level] ?? t.level,
    location: t.location,
    salaryMin: t.salaryMin,
    salaryMax: t.salaryMax,
    skills: sanitizeSkills(t.skills),
    description: t.description,
    isRemote: t.isRemote,
    usageCount: t.usageCount,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    deletedAt: t.deletedAt?.toISOString() ?? null,
  };
}

export interface JobTemplateListFilters {
  search?: string;
}

export interface CreateJobTemplateInput {
  title: string;
  departmentId?: string;
  employmentType?: string;
  level?: string;
  location?: string;
  salaryMin?: number;
  salaryMax?: number;
  skills?: unknown;
  description?: string;
  isRemote?: boolean;
}

export class JobTemplateService {
  async list(filters: JobTemplateListFilters, workspaceId: string, db: PrismaClient): Promise<JobTemplateRow[]> {
    const where: Prisma.JobTemplateWhereInput = { workspaceId, deletedAt: null };
    if (filters.search?.trim()) where.title = { contains: filters.search.trim(), mode: 'insensitive' };
    const rows = await db.jobTemplate.findMany({ where, include: TEMPLATE_INCLUDE, orderBy: { updatedAt: 'desc' } });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<JobTemplateRow | null> {
    const t = await db.jobTemplate.findFirst({ where: { id, workspaceId, deletedAt: null }, include: TEMPLATE_INCLUDE });
    return t ? toRow(t) : null;
  }

  private async resolveDepartment(workspaceId: string, departmentId: string | undefined, db: PrismaClient): Promise<string | null> {
    if (!departmentId) return null;
    const dept = await db.department.findFirst({ where: { id: departmentId, workspaceId, deletedAt: null }, select: { id: true } });
    return dept?.id ?? null;
  }

  async create(input: CreateJobTemplateInput, workspaceId: string, db: PrismaClient): Promise<JobTemplateRow> {
    if (!input.title?.trim()) throw new Error('Template title is required');
    const existing = await db.jobTemplate.findFirst({
      where: { workspaceId, title: { equals: input.title.trim(), mode: 'insensitive' }, deletedAt: null },
      select: { id: true },
    });
    if (existing) throw new Error('A template with this title already exists');

    assertSalaryRange(input.salaryMin, input.salaryMax);
    const departmentId = await this.resolveDepartment(workspaceId, input.departmentId, db);

    const template = await db.jobTemplate.create({
      data: {
        workspaceId,
        title: input.title.trim(),
        departmentId,
        employmentType: normalizeType(input.employmentType) ?? 'FULL_TIME',
        level: normalizeLevel(input.level) ?? 'MID',
        location: input.location?.trim() || null,
        salaryMin: input.salaryMin ?? null,
        salaryMax: input.salaryMax ?? null,
        skills: sanitizeSkills(input.skills) as unknown as Prisma.InputJsonValue,
        description: input.description?.trim() || null,
        isRemote: input.isRemote ?? false,
      },
      include: TEMPLATE_INCLUDE,
    });
    return toRow(template);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<JobTemplateRow> {
    const existing = await db.jobTemplate.findFirst({ where: { id, workspaceId }, select: { id: true, salaryMin: true, salaryMax: true } });
    if (!existing) throw new Error('Template not found');

    const data: Prisma.JobTemplateUpdateInput = {};
    if (typeof patch.title === 'string' && patch.title.trim()) {
      const nameConflict = await db.jobTemplate.findFirst({
        where: { workspaceId, title: { equals: patch.title.trim(), mode: 'insensitive' }, deletedAt: null, id: { not: id } },
        select: { id: true },
      });
      if (nameConflict) throw new Error('A template with this title already exists');
      data.title = patch.title.trim();
    }
    if (patch.departmentId !== undefined) {
      const departmentId = await this.resolveDepartment(workspaceId, patch.departmentId as string | undefined, db);
      data.department = departmentId ? { connect: { id: departmentId } } : { disconnect: true };
    }
    const type = normalizeType(patch.employmentType);
    if (type) data.employmentType = type;
    const level = normalizeLevel(patch.level);
    if (level) data.level = level;
    if (patch.location !== undefined) data.location = (patch.location as string | null)?.toString().trim() || null;
    if (patch.salaryMin !== undefined) data.salaryMin = patch.salaryMin === null ? null : Number(patch.salaryMin);
    if (patch.salaryMax !== undefined) data.salaryMax = patch.salaryMax === null ? null : Number(patch.salaryMax);
    assertSalaryRange(data.salaryMin ?? (patch.salaryMin === undefined ? existing.salaryMin : null), data.salaryMax ?? (patch.salaryMax === undefined ? existing.salaryMax : null));
    if (patch.skills !== undefined) data.skills = sanitizeSkills(patch.skills) as unknown as Prisma.InputJsonValue;
    if (patch.description !== undefined) data.description = (patch.description as string | null)?.toString().trim() || null;
    if (typeof patch.isRemote === 'boolean') data.isRemote = patch.isRemote;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const template = await db.jobTemplate.update({ where: { id }, data, include: TEMPLATE_INCLUDE });
    return toRow(template);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.jobTemplate.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Template not found');
    await db.jobTemplate.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.jobTemplate.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.jobTemplate.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  /** "Use template" — creates a real Job from the template's fields and bumps usageCount. */
  async apply(id: string, workspaceId: string, db: PrismaClient): Promise<{ jobId: string }> {
    const template = await db.jobTemplate.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!template) throw new Error('Template not found');

    const job = await db.job.create({
      data: {
        workspaceId,
        title: template.title,
        description: template.description,
        departmentId: template.departmentId,
        location: template.location,
        employmentType: template.employmentType,
        level: template.level,
        salaryMin: template.salaryMin,
        salaryMax: template.salaryMax,
        skills: template.skills as unknown as Prisma.InputJsonValue,
        isRemote: template.isRemote,
        status: 'OPEN',
      },
    });
    await db.jobTemplate.update({ where: { id }, data: { usageCount: { increment: 1 } } });

    return { jobId: job.id };
  }
}

export const jobTemplateService = new JobTemplateService();
