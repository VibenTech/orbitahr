import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Interview service — scheduled interviews for a Job/JobApplication.
   Panel members are captured as free-text names (interviewerNames),
   matching the "tags" input on the create-interview form.
──────────────────────────────────────────────────────────────────── */

export interface InterviewRow {
  id: string;
  jobId: string | null;
  applicationId: string | null;
  candidateName: string;
  candidateEmail: string | null;
  role: string;
  type: string;
  scheduledAt: string;
  duration: number;
  location: string | null;
  status: string;
  rating: number | null;
  notes: string | null;
  interviewers: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(i: Prisma.InterviewGetPayload<Record<string, never>>): InterviewRow {
  return {
    id: i.id,
    jobId: i.jobId,
    applicationId: i.applicationId,
    candidateName: i.candidateName,
    candidateEmail: i.candidateEmail,
    role: i.role,
    type: i.type,
    scheduledAt: i.scheduledDate.toISOString(),
    duration: i.durationMinutes,
    location: null,
    status: i.status,
    rating: i.rating,
    notes: i.notes,
    interviewers: i.interviewerNames,
    createdAt: i.createdAt.toISOString(),
    updatedAt: i.updatedAt.toISOString(),
    deletedAt: i.deletedAt?.toISOString() ?? null,
  };
}

const TYPES = ['SCREENING', 'TECHNICAL', 'SYSTEM_DESIGN', 'CULTURAL', 'PANEL'] as const;
const STATUSES = ['SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as const;

function normalizeType(v: unknown): (typeof TYPES)[number] | undefined {
  if (typeof v !== 'string') return undefined;
  const up = v.toUpperCase().replace(/\s+/g, '_');
  return (TYPES as readonly string[]).includes(up) ? (up as any) : undefined;
}

function normalizeStatus(v: unknown): (typeof STATUSES)[number] | undefined {
  if (typeof v !== 'string') return undefined;
  const up = v.toUpperCase().replace(/\s+/g, '_');
  return (STATUSES as readonly string[]).includes(up) ? (up as any) : undefined;
}

function sanitizeNames(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).map((s) => s.trim());
}

export interface InterviewListFilters {
  jobId?: string;
  applicationId?: string;
}

export interface CreateInterviewInput {
  jobId?: string;
  applicationId?: string;
  candidateName: string;
  candidateEmail?: string;
  role: string;
  type?: string;
  scheduledAt: string;
  duration?: number;
  interviewers?: unknown;
  notes?: string;
}

export class InterviewService {
  async list(filters: InterviewListFilters, workspaceId: string, db: PrismaClient): Promise<InterviewRow[]> {
    const where: Prisma.InterviewWhereInput = { workspaceId, deletedAt: null };
    if (filters.jobId) where.jobId = filters.jobId;
    if (filters.applicationId) where.applicationId = filters.applicationId;
    const rows = await db.interview.findMany({ where, orderBy: { scheduledDate: 'desc' } });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<InterviewRow | null> {
    const i = await db.interview.findFirst({ where: { id, workspaceId, deletedAt: null } });
    return i ? toRow(i) : null;
  }

  async create(input: CreateInterviewInput, workspaceId: string, db: PrismaClient): Promise<InterviewRow> {
    if (!input.candidateName?.trim()) throw new Error('Candidate name is required');
    if (!input.role?.trim()) throw new Error('Role is required');
    if (!input.scheduledAt) throw new Error('Scheduled date/time is required');

    let jobId: string | undefined;
    if (input.jobId) {
      const job = await db.job.findFirst({ where: { id: input.jobId, workspaceId, deletedAt: null }, select: { id: true } });
      jobId = job?.id;
    }
    let applicationId: string | undefined;
    if (input.applicationId) {
      const app = await db.jobApplication.findFirst({ where: { id: input.applicationId, workspaceId, deletedAt: null }, select: { id: true } });
      applicationId = app?.id;
    }

    const interview = await db.interview.create({
      data: {
        workspaceId,
        jobId,
        applicationId,
        candidateName: input.candidateName.trim(),
        candidateEmail: input.candidateEmail?.trim() || null,
        role: input.role.trim(),
        type: normalizeType(input.type) ?? 'SCREENING',
        scheduledDate: new Date(input.scheduledAt),
        durationMinutes: input.duration && input.duration > 0 ? Math.trunc(input.duration) : 60,
        interviewerNames: sanitizeNames(input.interviewers),
        notes: input.notes?.trim() || null,
      },
    });
    return toRow(interview);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<InterviewRow> {
    const existing = await db.interview.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Interview not found');

    const data: Prisma.InterviewUpdateInput = {};
    if (typeof patch.candidateName === 'string' && patch.candidateName.trim()) data.candidateName = patch.candidateName.trim();
    if (patch.candidateEmail !== undefined) data.candidateEmail = (patch.candidateEmail as string | null)?.toString().trim() || null;
    if (typeof patch.role === 'string' && patch.role.trim()) data.role = patch.role.trim();
    const type = normalizeType(patch.type);
    if (type) data.type = type;
    if (patch.scheduledAt !== undefined) data.scheduledDate = new Date(patch.scheduledAt as string);
    if (patch.duration !== undefined) data.durationMinutes = Math.max(15, Math.trunc(Number(patch.duration)));
    const status = normalizeStatus(patch.status);
    if (status) data.status = status;
    if (patch.rating !== undefined) data.rating = patch.rating === null ? null : Number(patch.rating);
    if (patch.notes !== undefined) data.notes = (patch.notes as string | null)?.toString().trim() || null;
    if (patch.interviewers !== undefined) data.interviewerNames = sanitizeNames(patch.interviewers);
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const interview = await db.interview.update({ where: { id }, data });
    return toRow(interview);
  }

  async remove(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.interview.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Interview not found');
    await db.interview.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.interview.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.interview.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }
}

export const interviewService = new InterviewService();
