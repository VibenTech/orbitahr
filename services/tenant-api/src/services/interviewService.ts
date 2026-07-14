import type { Prisma, PrismaClient } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   Interview service — scheduled interviews, panels, and rubric templates.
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
  meetingUrl: string | null;
  status: string;
  rating: number | null;
  recommendation: string | null;
  feedback: string | null;
  notes: string | null;
  interviewerId: string | null;
  interviewers: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface InterviewPanelRow {
  id: string;
  name: string;
  stage: string;
  members: string[];
  rubric: string | null;
  tone: string;
  scheduledCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface InterviewTemplateRow {
  id: string;
  name: string;
  type: string;
  stages: number;
  criteria: string[];
  tone: string;
  usesCount: number;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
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
    location: i.location,
    meetingUrl: i.meetingUrl,
    status: i.status,
    rating: i.rating,
    recommendation: i.recommendation,
    feedback: i.feedback,
    notes: i.notes,
    interviewerId: i.interviewerId,
    interviewers: i.interviewerNames,
    createdAt: i.createdAt.toISOString(),
    updatedAt: i.updatedAt.toISOString(),
    deletedAt: i.deletedAt?.toISOString() ?? null,
  };
}

function toPanelRow(p: Prisma.InterviewPanelGetPayload<Record<string, never>>): InterviewPanelRow {
  return {
    id: p.id,
    name: p.name,
    stage: p.stage,
    members: p.members,
    rubric: p.rubric,
    tone: p.tone,
    scheduledCount: p.scheduledCount,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function toTemplateRow(t: Prisma.InterviewTemplateGetPayload<Record<string, never>>): InterviewTemplateRow {
  let parsedCriteria: string[] = [];
  if (Array.isArray(t.criteria)) {
    parsedCriteria = t.criteria.filter((c): c is string => typeof c === 'string');
  } else if (typeof t.criteria === 'string') {
    try {
      parsedCriteria = JSON.parse(t.criteria);
    } catch {
      parsedCriteria = [t.criteria];
    }
  }

  return {
    id: t.id,
    name: t.name,
    type: t.type,
    stages: t.stages,
    criteria: parsedCriteria,
    tone: t.tone,
    usesCount: t.usesCount,
    lastUsedAt: t.lastUsedAt?.toISOString() ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

const TYPES = ['SCREENING', 'TECHNICAL', 'SYSTEM_DESIGN', 'CULTURAL', 'PANEL'] as const;
const STATUSES = ['SCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'] as const;
const RECOMMENDATIONS = ['STRONG_HIRE', 'HIRE', 'NO_HIRE', 'STRONG_NO_HIRE'] as const;

function normalizeType(v: unknown): (typeof TYPES)[number] | undefined {
  if (typeof v !== 'string') return undefined;
  const up = v.toUpperCase().replace(/[\s-]+/g, '_');
  return (TYPES as readonly string[]).includes(up) ? (up as any) : undefined;
}

function normalizeStatus(v: unknown): (typeof STATUSES)[number] | undefined {
  if (typeof v !== 'string') return undefined;
  const up = v.toUpperCase().replace(/[\s-]+/g, '_');
  return (STATUSES as readonly string[]).includes(up) ? (up as any) : undefined;
}

function normalizeRecommendation(v: unknown): (typeof RECOMMENDATIONS)[number] | undefined {
  if (typeof v !== 'string') return undefined;
  const up = v.toUpperCase().replace(/[\s-]+/g, '_');
  return (RECOMMENDATIONS as readonly string[]).includes(up) ? (up as any) : undefined;
}

function sanitizeNames(input: unknown): string[] {
  if (!Array.isArray(input)) {
    if (typeof input === 'string') {
      return input.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [];
  }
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
  location?: string;
  meetingUrl?: string;
  rating?: number;
  recommendation?: string;
  feedback?: string;
  interviewerId?: string;
  interviewers?: unknown;
  notes?: string;
}

const DEFAULT_PANELS = [
  { name: 'Engineering — Final', stage: 'Onsite · Final', members: ['Diego Torres', 'Sarah Chen', 'Tom Walsh'], rubric: 'Tech + System Design + Cultural', tone: 'primary', scheduledCount: 4 },
  { name: 'Design — Portfolio', stage: 'Onsite · Round 2', members: ['Emma Wilson', 'Sophie Laurent'], rubric: 'Portfolio review + Design crit', tone: 'info', scheduledCount: 2 },
  { name: 'Sales — Mock Pitch', stage: 'Onsite · Final', members: ['James Okafor', 'Alex Morgan'], rubric: 'Discovery + Demo + Close', tone: 'success', scheduledCount: 3 },
  { name: 'Data — Technical', stage: 'Virtual · Round 3', members: ['Raj Sharma'], rubric: 'ML fundamentals + Case study', tone: 'warning', scheduledCount: 2 },
  { name: 'Leadership — Executive', stage: 'Onsite · Final', members: ['Priya Patel', 'Alex Morgan', 'Sarah Chen'], rubric: 'Strategy + Leadership + Cultural', tone: 'destructive', scheduledCount: 1 },
  { name: 'People — Cultural', stage: 'Virtual · Round 1', members: ['Priya Patel'], rubric: 'Values alignment + Behavioral', tone: 'primary', scheduledCount: 5 },
];

const DEFAULT_TEMPLATES = [
  { name: 'Backend System Design', type: 'SYSTEM_DESIGN' as const, stages: 3, tone: 'primary', usesCount: 14, criteria: ['Scoping & requirements', 'API design', 'Data modeling', 'Scalability & trade-offs'] },
  { name: 'Frontend Live Coding', type: 'TECHNICAL' as const, stages: 2, tone: 'info', usesCount: 11, criteria: ['Code quality', 'React patterns', 'Accessibility', 'Testing mindset'] },
  { name: 'Cultural & Values', type: 'CULTURAL' as const, stages: 1, tone: 'success', usesCount: 22, criteria: ['Collaboration', 'Ownership', 'Growth mindset', 'Customer empathy'] },
  { name: 'Sales Mock Pitch', type: 'PANEL' as const, stages: 2, tone: 'warning', usesCount: 8, criteria: ['Discovery', 'Demo fluency', 'Objection handling', 'Close technique'] },
  { name: 'Data Science Case', type: 'TECHNICAL' as const, stages: 3, tone: 'destructive', usesCount: 6, criteria: ['Problem framing', 'Feature engineering', 'Model selection', 'Business impact'] },
  { name: 'Leadership Behavioral', type: 'CULTURAL' as const, stages: 1, tone: 'primary', usesCount: 9, criteria: ['Vision', 'People leadership', 'Conflict resolution', 'Stakeholder mgmt'] },
];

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
        location: input.location?.trim() || null,
        meetingUrl: input.meetingUrl?.trim() || null,
        rating: input.rating !== undefined && input.rating !== null ? Number(input.rating) : null,
        recommendation: normalizeRecommendation(input.recommendation),
        feedback: input.feedback?.trim() || null,
        interviewerId: input.interviewerId?.trim() || null,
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
    if (patch.location !== undefined) data.location = (patch.location as string | null)?.toString().trim() || null;
    if (patch.meetingUrl !== undefined) data.meetingUrl = (patch.meetingUrl as string | null)?.toString().trim() || null;
    if (patch.rating !== undefined) data.rating = patch.rating === null || patch.rating === '' ? null : Number(patch.rating);
    const recommendation = normalizeRecommendation(patch.recommendation);
    if (patch.recommendation !== undefined) data.recommendation = recommendation ?? null;
    if (patch.feedback !== undefined) data.feedback = (patch.feedback as string | null)?.toString().trim() || null;
    if (patch.notes !== undefined) data.notes = (patch.notes as string | null)?.toString().trim() || null;
    if (patch.interviewerId !== undefined) data.interviewerId = (patch.interviewerId as string | null)?.toString().trim() || null;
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

  /* ─── Panels Methods ─────────────────────────────────────────────── */

  async listPanels(workspaceId: string, db: PrismaClient): Promise<InterviewPanelRow[]> {
    let panels = await db.interviewPanel.findMany({ where: { workspaceId, deletedAt: null }, orderBy: { createdAt: 'asc' } });
    if (panels.length === 0) {
      await db.interviewPanel.createMany({
        data: DEFAULT_PANELS.map((p) => ({ ...p, workspaceId })),
      });
      panels = await db.interviewPanel.findMany({ where: { workspaceId, deletedAt: null }, orderBy: { createdAt: 'asc' } });
    }
    return panels.map(toPanelRow);
  }

  async createPanel(input: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<InterviewPanelRow> {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name) throw new Error('Panel name is required');
    const stage = typeof input.stage === 'string' && input.stage.trim() ? input.stage.trim() : 'Onsite · Round 1';
    const members = sanitizeNames(input.members);
    const rubric = typeof input.rubric === 'string' ? input.rubric.trim() : null;
    const tone = typeof input.tone === 'string' ? input.tone : 'primary';

    const panel = await db.interviewPanel.create({
      data: { workspaceId, name, stage, members, rubric, tone },
    });
    return toPanelRow(panel);
  }

  async updatePanel(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<InterviewPanelRow> {
    const existing = await db.interviewPanel.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) throw new Error('Panel not found');

    const data: Prisma.InterviewPanelUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (typeof patch.stage === 'string' && patch.stage.trim()) data.stage = patch.stage.trim();
    if (patch.members !== undefined) data.members = sanitizeNames(patch.members);
    if (patch.rubric !== undefined) data.rubric = (patch.rubric as string | null)?.toString().trim() || null;
    if (typeof patch.tone === 'string') data.tone = patch.tone;

    const panel = await db.interviewPanel.update({ where: { id }, data });
    return toPanelRow(panel);
  }

  async deletePanel(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.interviewPanel.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) throw new Error('Panel not found');
    await db.interviewPanel.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  /* ─── Templates Methods ─────────────────────────────────────────── */

  async listTemplates(workspaceId: string, db: PrismaClient): Promise<InterviewTemplateRow[]> {
    let templates = await db.interviewTemplate.findMany({ where: { workspaceId, deletedAt: null }, orderBy: { createdAt: 'asc' } });
    if (templates.length === 0) {
      await db.interviewTemplate.createMany({
        data: DEFAULT_TEMPLATES.map((t) => ({ ...t, workspaceId })),
      });
      templates = await db.interviewTemplate.findMany({ where: { workspaceId, deletedAt: null }, orderBy: { createdAt: 'asc' } });
    }
    return templates.map(toTemplateRow);
  }

  async createTemplate(input: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<InterviewTemplateRow> {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name) throw new Error('Template name is required');
    const type = normalizeType(input.type) ?? 'TECHNICAL';
    const stages = typeof input.stages === 'number' ? input.stages : 1;
    const tone = typeof input.tone === 'string' ? input.tone : 'primary';
    const criteria = Array.isArray(input.criteria) ? input.criteria : sanitizeNames(input.criteria);

    const template = await db.interviewTemplate.create({
      data: { workspaceId, name, type, stages, tone, criteria },
    });
    return toTemplateRow(template);
  }

  async updateTemplate(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<InterviewTemplateRow> {
    const existing = await db.interviewTemplate.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) throw new Error('Template not found');

    const data: Prisma.InterviewTemplateUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    const type = normalizeType(patch.type);
    if (type) data.type = type;
    if (patch.stages !== undefined) data.stages = Math.max(1, Number(patch.stages));
    if (typeof patch.tone === 'string') data.tone = patch.tone;
    if (patch.criteria !== undefined) data.criteria = Array.isArray(patch.criteria) ? patch.criteria : sanitizeNames(patch.criteria);
    if (patch.usesCount !== undefined) data.usesCount = Number(patch.usesCount);

    const template = await db.interviewTemplate.update({ where: { id }, data });
    return toTemplateRow(template);
  }

  async deleteTemplate(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.interviewTemplate.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) throw new Error('Template not found');
    await db.interviewTemplate.update({ where: { id }, data: { deletedAt: new Date() } });
  }
}

export const interviewService = new InterviewService();
