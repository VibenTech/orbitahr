import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   JobApplication service — a candidate's application to a Job. `stage`
   is the column a Kanban card sits in on the hiring-pipeline board;
   updateStage() is what drag-and-drop calls to persist a move.
──────────────────────────────────────────────────────────────────── */

const APPLICATION_INCLUDE = {
  job: { select: { id: true, title: true } },
} satisfies Prisma.JobApplicationInclude;

type ApplicationWithJob = Prisma.JobApplicationGetPayload<{ include: typeof APPLICATION_INCLUDE }>;

export interface JobApplicationRow {
  id: string;
  jobId: string;
  jobTitle: string;
  candidateName: string;
  candidateEmail: string | null;
  candidatePhone: string | null;
  source: string | null;
  resumeUrl: string | null;
  coverLetter: string | null;
  stage: string;
  score: number | null;
  rating: number | null;
  notes: string | null;
  rejectionReason: string | null;
  appliedDate: string;
  hiredAt: string | null;
  rejectedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

const STAGES = ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED'] as const;
type Stage = (typeof STAGES)[number];

function normalizeStage(v: unknown): Stage | undefined {
  if (typeof v !== 'string') return undefined;
  const up = v.toUpperCase();
  return (STAGES as readonly string[]).includes(up) ? (up as Stage) : undefined;
}

function toRow(a: ApplicationWithJob): JobApplicationRow {
  return {
    id: a.id,
    jobId: a.jobId,
    jobTitle: a.job.title,
    candidateName: a.candidateName,
    candidateEmail: a.candidateEmail,
    candidatePhone: a.candidatePhone,
    source: a.source,
    resumeUrl: a.resumeUrl,
    coverLetter: a.coverLetter,
    stage: a.stage,
    score: a.score,
    rating: a.rating,
    notes: a.notes,
    rejectionReason: a.rejectionReason,
    appliedDate: a.appliedDate.toISOString(),
    hiredAt: a.hiredAt?.toISOString() ?? null,
    rejectedAt: a.rejectedAt?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    deletedAt: a.deletedAt?.toISOString() ?? null,
  };
}

export interface JobApplicationListFilters {
  jobId?: string;
  stage?: string;
  search?: string;
}

export interface CreateJobApplicationInput {
  jobId: string;
  candidateName: string;
  candidateEmail?: string;
  candidatePhone?: string;
  source?: string;
  resumeUrl?: string;
  coverLetter?: string;
  stage?: string;
  score?: number;
  notes?: string;
}

export class JobApplicationService {
  async list(filters: JobApplicationListFilters, workspaceId: string, db: PrismaClient): Promise<JobApplicationRow[]> {
    const where: Prisma.JobApplicationWhereInput = { workspaceId, deletedAt: null };
    if (filters.jobId) where.jobId = filters.jobId;
    const stage = normalizeStage(filters.stage);
    if (stage) where.stage = stage;
    if (filters.search?.trim()) where.candidateName = { contains: filters.search.trim(), mode: 'insensitive' };
    const rows = await db.jobApplication.findMany({ where, include: APPLICATION_INCLUDE, orderBy: { appliedDate: 'desc' } });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<JobApplicationRow | null> {
    const a = await db.jobApplication.findFirst({ where: { id, workspaceId, deletedAt: null }, include: APPLICATION_INCLUDE });
    return a ? toRow(a) : null;
  }

  async create(input: CreateJobApplicationInput, workspaceId: string, db: PrismaClient): Promise<JobApplicationRow> {
    if (!input.jobId) throw new Error('Job is required');
    if (!input.candidateName?.trim()) throw new Error('Candidate name is required');
    const job = await db.job.findFirst({ where: { id: input.jobId, workspaceId, deletedAt: null }, select: { id: true } });
    if (!job) throw new Error('Job not found');
    const email = input.candidateEmail?.trim();
    if (email) {
      const duplicate = await db.jobApplication.findFirst({
        where: { jobId: input.jobId, workspaceId, deletedAt: null, candidateEmail: { equals: email, mode: 'insensitive' } },
        select: { id: true },
      });
      if (duplicate) throw new Error('An application from this email already exists for this job');
    }

    const application = await db.jobApplication.create({
      data: {
        workspaceId,
        jobId: input.jobId,
        candidateName: input.candidateName.trim(),
        candidateEmail: input.candidateEmail?.trim() || null,
        candidatePhone: input.candidatePhone?.trim() || null,
        source: input.source?.trim() || null,
        resumeUrl: input.resumeUrl?.trim() || null,
        coverLetter: input.coverLetter?.trim() || null,
        stage: normalizeStage(input.stage) ?? 'APPLIED',
        score: input.score !== undefined ? Math.max(0, Math.min(100, Math.trunc(input.score))) : null,
        notes: input.notes?.trim() || null,
      },
      include: APPLICATION_INCLUDE,
    });
    return toRow(application);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<JobApplicationRow> {
    const existing = await db.jobApplication.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Application not found');

    const data: Prisma.JobApplicationUpdateInput = {};
    if (typeof patch.candidateName === 'string' && patch.candidateName.trim()) data.candidateName = patch.candidateName.trim();
    if (patch.candidateEmail !== undefined) data.candidateEmail = (patch.candidateEmail as string | null)?.toString().trim() || null;
    if (patch.candidatePhone !== undefined) data.candidatePhone = (patch.candidatePhone as string | null)?.toString().trim() || null;
    if (patch.source !== undefined) data.source = (patch.source as string | null)?.toString().trim() || null;
    if (patch.resumeUrl !== undefined) data.resumeUrl = (patch.resumeUrl as string | null)?.toString().trim() || null;
    if (patch.notes !== undefined) data.notes = (patch.notes as string | null)?.toString().trim() || null;
    if (patch.score !== undefined) data.score = patch.score === null ? null : Math.max(0, Math.min(100, Math.trunc(Number(patch.score))));
    if (patch.rating !== undefined) data.rating = patch.rating === null ? null : Number(patch.rating);
    if (patch.rejectionReason !== undefined) data.rejectionReason = (patch.rejectionReason as string | null)?.toString().trim() || null;

    const requested = patch.stage ?? patch.status;
    const stage = normalizeStage(requested);
    if (requested !== undefined && !stage) throw new Error(`Stage must be one of: ${STAGES.join(', ')}`);
    if (stage) {
      data.stage = stage;
      if (stage === 'HIRED') data.hiredAt = new Date();
      if (stage === 'REJECTED') data.rejectedAt = new Date();
    }
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const application = await db.jobApplication.update({ where: { id }, data, include: APPLICATION_INCLUDE });
    return toRow(application);
  }

  async remove(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.jobApplication.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Application not found');
    await db.jobApplication.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.jobApplication.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.jobApplication.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }
}

export const jobApplicationService = new JobApplicationService();
