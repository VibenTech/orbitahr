import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Job service — open positions / postings. Candidate pipeline lives in
   JobApplication (see jobApplicationService.ts).
──────────────────────────────────────────────────────────────────── */

const JOB_INCLUDE = {
  department: { select: { name: true } },
  hiringManager: { select: { firstName: true, lastName: true } },
  _count: { select: { applications: { where: { deletedAt: null } } } },
} satisfies Prisma.JobInclude;

type JobWithRelations = Prisma.JobGetPayload<{ include: typeof JOB_INCLUDE }>;

export interface JobRow {
  id: string;
  title: string;
  description: string | null;
  departmentId: string | null;
  department: string | null;
  location: string | null;
  type: string;
  level: string;
  experienceLevel: string;
  openings: number;
  salaryMin: number | null;
  salaryMax: number | null;
  skills: string[];
  status: string;
  isRemote: boolean;
  deadline: string | null;
  hiringManagerId: string | null;
  hiringManager: string | null;
  createdById: string | null;
  applicants: number;
  postedDate: string;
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

function toRow(j: JobWithRelations): JobRow {
  return {
    id: j.id,
    title: j.title,
    description: j.description,
    departmentId: j.departmentId,
    department: j.department?.name ?? null,
    location: j.location,
    type: j.employmentType,
    level: j.level,
    experienceLevel: LEVEL_LABEL[j.level] ?? j.level,
    openings: j.openings,
    salaryMin: j.salaryMin,
    salaryMax: j.salaryMax,
    skills: sanitizeSkills(j.skills),
    status: j.status.toLowerCase().replace(/_/g, '-'),
    isRemote: j.isRemote,
    deadline: j.deadline?.toISOString() ?? null,
    hiringManagerId: j.hiringManagerId,
    hiringManager: j.hiringManager ? `${j.hiringManager.firstName} ${j.hiringManager.lastName}`.trim() : null,
    createdById: j.hiringManagerId,
    applicants: j._count.applications,
    postedDate: j.postedDate.toISOString(),
    createdAt: j.createdAt.toISOString(),
    updatedAt: j.updatedAt.toISOString(),
    deletedAt: j.deletedAt?.toISOString() ?? null,
  };
}

const STATUS_MAP: Record<string, 'OPEN' | 'ON_HOLD' | 'FILLED' | 'CLOSED'> = {
  open: 'OPEN',
  'on-hold': 'ON_HOLD',
  on_hold: 'ON_HOLD',
  filled: 'FILLED',
  closed: 'CLOSED',
};

function normalizeStatus(v: unknown): 'OPEN' | 'ON_HOLD' | 'FILLED' | 'CLOSED' | undefined {
  if (typeof v !== 'string') return undefined;
  return STATUS_MAP[v.toLowerCase()] ?? (['OPEN', 'ON_HOLD', 'FILLED', 'CLOSED'].includes(v.toUpperCase()) ? (v.toUpperCase() as any) : undefined);
}

const TYPE_MAP: Record<string, 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN'> = {
  'full-time': 'FULL_TIME',
  full_time: 'FULL_TIME',
  'part-time': 'PART_TIME',
  part_time: 'PART_TIME',
  contract: 'CONTRACT',
  intern: 'INTERN',
  internship: 'INTERN',
};

function normalizeType(v: unknown): 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERN' | undefined {
  if (typeof v !== 'string') return undefined;
  return TYPE_MAP[v.toLowerCase()] ?? (['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'].includes(v.toUpperCase()) ? (v.toUpperCase() as any) : undefined);
}

function normalizeLevel(v: unknown): 'ENTRY' | 'MID' | 'SENIOR' | 'LEAD' | 'MANAGER' | undefined {
  if (typeof v !== 'string') return undefined;
  const up = v.toUpperCase();
  return ['ENTRY', 'MID', 'SENIOR', 'LEAD', 'MANAGER'].includes(up) ? (up as any) : undefined;
}

export interface JobListFilters {
  search?: string;
  status?: string;
}

export interface CreateJobInput {
  title: string;
  description?: string;
  departmentId?: string;
  location?: string;
  type?: string;
  level?: string;
  openings?: number;
  salaryMin?: number;
  salaryMax?: number;
  skills?: unknown;
  status?: string;
  isRemote?: boolean;
  deadline?: string;
  hiringManagerId?: string;
}

export function assertSalaryRange(min: unknown, max: unknown): void {
  if (Number(min ?? 0) < 0 || Number(max ?? 0) < 0) throw new Error('Salary cannot be negative');
  if (min != null && max != null && Number(min) > Number(max)) throw new Error('Minimum salary cannot be more than the maximum');
}

export class JobService {
  async list(filters: JobListFilters, workspaceId: string, db: PrismaClient): Promise<JobRow[]> {
    const where: Prisma.JobWhereInput = { workspaceId, deletedAt: null };
    if (filters.search?.trim()) where.title = { contains: filters.search.trim(), mode: 'insensitive' };
    const status = normalizeStatus(filters.status);
    if (status) where.status = status;
    const rows = await db.job.findMany({ where, include: JOB_INCLUDE, orderBy: { postedDate: 'desc' } });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<JobRow | null> {
    const j = await db.job.findFirst({ where: { id, workspaceId, deletedAt: null }, include: JOB_INCLUDE });
    return j ? toRow(j) : null;
  }

  async create(input: CreateJobInput, workspaceId: string, db: PrismaClient): Promise<JobRow> {
    if (!input.title?.trim()) throw new Error('Job title is required');
    assertSalaryRange(input.salaryMin, input.salaryMax);

    let hiringManagerId: string | undefined;
    if (input.hiringManagerId) {
      const mgr = await db.employee.findFirst({ where: { id: input.hiringManagerId, workspaceId, deletedAt: null }, select: { id: true } });
      hiringManagerId = mgr?.id;
    }
    let departmentId: string | undefined;
    if (input.departmentId) {
      const dept = await db.department.findFirst({ where: { id: input.departmentId, workspaceId, deletedAt: null }, select: { id: true } });
      departmentId = dept?.id;
    }

    const job = await db.job.create({
      data: {
        workspaceId,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        departmentId,
        location: input.location?.trim() || null,
        employmentType: normalizeType(input.type) ?? 'FULL_TIME',
        level: normalizeLevel(input.level) ?? 'MID',
        openings: input.openings && input.openings > 0 ? Math.trunc(input.openings) : 1,
        salaryMin: input.salaryMin ?? null,
        salaryMax: input.salaryMax ?? null,
        skills: sanitizeSkills(input.skills) as unknown as Prisma.InputJsonValue,
        status: normalizeStatus(input.status) ?? 'OPEN',
        isRemote: input.isRemote ?? false,
        deadline: input.deadline ? new Date(input.deadline) : null,
        hiringManagerId,
      },
      include: JOB_INCLUDE,
    });
    return toRow(job);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<JobRow> {
    const existing = await db.job.findFirst({ where: { id, workspaceId }, select: { id: true, salaryMin: true, salaryMax: true } });
    if (!existing) throw new Error('Job not found');
    if (patch.salaryMin !== undefined || patch.salaryMax !== undefined) {
      assertSalaryRange(patch.salaryMin === undefined ? existing.salaryMin : patch.salaryMin, patch.salaryMax === undefined ? existing.salaryMax : patch.salaryMax);
    }

    const data: Prisma.JobUpdateInput = {};
    if (typeof patch.title === 'string' && patch.title.trim()) data.title = patch.title.trim();
    if (patch.description !== undefined) data.description = (patch.description as string | null)?.toString().trim() || null;
    if (patch.departmentId !== undefined) {
      if (patch.departmentId) {
        const dept = await db.department.findFirst({ where: { id: patch.departmentId as string, workspaceId, deletedAt: null }, select: { id: true } });
        data.department = dept ? { connect: { id: dept.id } } : { disconnect: true };
      } else {
        data.department = { disconnect: true };
      }
    }
    if (patch.location !== undefined) data.location = (patch.location as string | null)?.toString().trim() || null;
    const type = normalizeType(patch.type);
    if (type) data.employmentType = type;
    const level = normalizeLevel(patch.level);
    if (level) data.level = level;
    if (patch.openings !== undefined && Number.isFinite(Number(patch.openings))) data.openings = Math.max(1, Math.trunc(Number(patch.openings)));
    if (patch.salaryMin !== undefined) data.salaryMin = patch.salaryMin === null ? null : Number(patch.salaryMin);
    if (patch.salaryMax !== undefined) data.salaryMax = patch.salaryMax === null ? null : Number(patch.salaryMax);
    if (patch.skills !== undefined) data.skills = sanitizeSkills(patch.skills) as unknown as Prisma.InputJsonValue;
    const status = normalizeStatus(patch.status);
    if (status) data.status = status;
    if (typeof patch.isRemote === 'boolean') data.isRemote = patch.isRemote;
    if (patch.deadline !== undefined) data.deadline = patch.deadline ? new Date(patch.deadline as string) : null;
    if (patch.hiringManagerId !== undefined) {
      if (patch.hiringManagerId) {
        const mgr = await db.employee.findFirst({ where: { id: patch.hiringManagerId as string, workspaceId, deletedAt: null }, select: { id: true } });
        data.hiringManager = mgr ? { connect: { id: mgr.id } } : { disconnect: true };
      } else {
        data.hiringManager = { disconnect: true };
      }
    }
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const job = await db.job.update({ where: { id }, data, include: JOB_INCLUDE });
    return toRow(job);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.job.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Job not found');
    await db.job.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.job.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.job.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }
}

export const jobService = new JobService();
