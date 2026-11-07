import type { Request, Response } from 'express';
import { ApplicationStage, type PrismaClient } from '@prisma/tenant-client';
import { buildPublicJobsIntegrationDoc } from '../doc/publicJobsIntegration';
import { storageService } from '../services/storageService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';
import { publicServerErrorMessage } from '../utils/publicError';

type PublicJobRow = {
  id: string;
  title: string;
  description: string | null;
  department: { name: string } | null;
  location: string | null;
  employmentType: string;
  isRemote: boolean;
  salaryMin: number | null;
  salaryMax: number | null;
  postedDate: Date;
  skills: unknown;
};

async function getPublicWorkspaceId(db: PrismaClient): Promise<string | null> {
  const workspace = await db.workspace.findFirst({
    where: { isDefault: true, deletedAt: null },
    select: { id: true },
  });
  return workspace?.id ?? null;
}

function toPublicJob(job: PublicJobRow) {
  const skills = Array.isArray(job.skills)
    ? job.skills.filter((item): item is string => typeof item === 'string')
    : [];
  const salaryRange = job.salaryMin != null || job.salaryMax != null
    ? [job.salaryMin, job.salaryMax].map((value) => value == null ? null : new Intl.NumberFormat('en-US').format(value)).filter(Boolean).join(' – ')
    : undefined;
  return {
    id: job.id,
    title: job.title,
    description: job.description ?? '',
    department: job.department?.name ?? '',
    location: job.location ?? '',
    type: job.employmentType,
    isRemote: job.isRemote,
    ...(salaryRange ? { salaryRange } : {}),
    postedAt: job.postedDate.toISOString(),
    ...(skills.length ? { requirements: skills.join(', ') } : {}),
  };
}

function publicJobWhere(workspaceId: string) {
  return {
    workspaceId,
    status: 'OPEN' as const,
    deletedAt: null,
    OR: [{ deadline: null }, { deadline: { gte: new Date() } }],
  };
}

const RESUME_FILE_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function getActualMimeType(buffer: Buffer): string | null {
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) return 'application/pdf';
  if (buffer[0] === 0x50 && buffer[1] === 0x4b) return 'application/zip'; // could be docx
  if (buffer[0] === 0xd0 && buffer[1] === 0xcf) return 'application/msword'; // old doc format
  return null;
}

export class PublicJobController {
  /** Full integration guide + schemas + copy-paste examples (JSON). */
  getDocumentation = async (req: Request, res: Response): Promise<void> => {
    try {
      const slug = req.tenant?.slug;
      if (!slug) {
        res.status(400).json(errorResponse('Missing tenant context'));
        return;
      }
      const xfProto = req.get('x-forwarded-proto');
      const proto = (xfProto && xfProto.split(',')[0]?.trim()) || req.protocol;
      const xfHost = req.get('x-forwarded-host');
      const host =
        (xfHost && xfHost.split(',')[0]?.trim()) ||
        req.get('host') ||
        req.hostname ||
        'localhost';
      const baseUrl = `${proto}://${host}`;
      const doc = buildPublicJobsIntegrationDoc(baseUrl, slug);
      res.status(200).json(successResponse(doc, 'Integration reference'));
    } catch {
      res.status(500).json(errorResponse('Failed to build documentation'));
    }
  };

  listPublished = async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = await getPublicWorkspaceId(db);
      const rows = workspaceId
        ? await db.job.findMany({
            where: publicJobWhere(workspaceId),
            include: { department: { select: { name: true } } },
            orderBy: { postedDate: 'desc' },
          })
        : [];
      const items = rows.map(toPublicJob);
      res.status(200).json(successResponse({ items }, `${items.length} open role(s)`));
    } catch {
      res.status(500).json(errorResponse('Failed to list jobs'));
    }
  };

  getPublishedById = async (req: Request, res: Response): Promise<void> => {
    try {
      const rawId = req.params.id;
      const id = typeof rawId === 'string' ? rawId : Array.isArray(rawId) ? rawId[0] : undefined;
      if (!id) {
        res.status(400).json(errorResponse('Job id required'));
        return;
      }
      const db = getDb(req);
      const workspaceId = await getPublicWorkspaceId(db);
      const job = workspaceId
        ? await db.job.findFirst({
            where: { id, ...publicJobWhere(workspaceId) },
            include: { department: { select: { name: true } } },
          })
        : null;
      if (!job) {
        res.status(404).json(errorResponse('Job not found or not accepting public listings'));
        return;
      }
      res.status(200).json(successResponse(toPublicJob(job), 'Job'));
    } catch {
      res.status(500).json(errorResponse('Failed to load job'));
    }
  };

  submitApplication = async (req: Request, res: Response): Promise<void> => {
    try {
      type ResumeFile = { originalname: string; mimetype: string; buffer: Buffer };
      const file = (req as Request & { file?: ResumeFile }).file;

      const {
        jobId,
        candidateName,
        candidateEmail,
        candidatePhone,
        resume,
        coverLetter,
      } = req.body as Record<string, string | undefined>;

      if (!jobId || typeof jobId !== 'string') {
        res.status(400).json(errorResponse('jobId is required'));
        return;
      }
      const name = candidateName?.trim();
      const email = candidateEmail?.trim();
      if (!name || !email) {
        res.status(400).json(errorResponse('Candidate name and email are required'));
        return;
      }

      let resumeUrl: string | undefined;
      let resumeText = typeof resume === 'string' && resume.trim() !== '' ? resume.trim() : undefined;

      if (file) {
        if (!RESUME_FILE_MIMES.has(file.mimetype)) {
          res.status(400).json(errorResponse('Resume file must be PDF or Word (.doc, .docx)'));
          return;
        }
        // Server-side MIME validation via magic bytes (requires multer memoryStorage)
        const actualMime = getActualMimeType(file.buffer);
        const allowed = ['application/pdf', 'application/zip', 'application/msword'];
        if (!actualMime || !allowed.includes(actualMime)) {
          res.status(400).json({ success: false, message: 'Invalid file type. Only PDF and Word documents are accepted.' });
          return;
        }
        const tenantSlug = req.tenant?.slug;
        if (!tenantSlug) {
          res.status(400).json({ success: false, message: 'Workspace not found' });
          return;
        }
        try {
          const { url } = await storageService.upload(
            tenantSlug,
            'resumes',
            file.originalname,
            file.mimetype,
            file.buffer,
          );
          resumeUrl = url;
        } catch (e) {
          const quotaExceeded = e instanceof Error && 'code' in e && e.code === 'STORAGE_QUOTA_EXCEEDED';
          res.status(quotaExceeded ? 413 : 500).json(quotaExceeded
            ? { success: false, code: 'STORAGE_QUOTA_EXCEEDED', message: e.message }
            : errorResponse(publicServerErrorMessage(e, 'Failed to store resume file')));
          return;
        }
        if (!resumeText) {
          resumeText = `Uploaded resume: ${file.originalname}`;
        }
      }

      const db = getDb(req);
      const workspaceId = await getPublicWorkspaceId(db);
      const publishedJob = workspaceId
        ? await db.job.findFirst({ where: { id: jobId, ...publicJobWhere(workspaceId) }, select: { id: true, workspaceId: true } })
        : null;
      if (!publishedJob) {
        res.status(404).json(errorResponse('Job not found or not accepting public applications'));
        return;
      }

      const duplicate = await db.jobApplication.findFirst({
        where: { jobId, candidateEmail: email },
      });
      if (duplicate) {
        res.status(409).json(errorResponse('You have already applied for this position'));
        return;
      }

      const row = await db.jobApplication.create({
        data: {
          workspaceId: publishedJob.workspaceId,
          jobId,
          candidateName: name,
          candidateEmail: email,
          source: 'WEBSITE',
          stage: ApplicationStage.APPLIED,
          ...(candidatePhone != null && String(candidatePhone).trim() !== ''
            ? { candidatePhone: String(candidatePhone).trim() }
            : {}),
          ...(resumeUrl != null ? { resumeUrl } : {}),
          ...(coverLetter != null && String(coverLetter).trim() !== '' ? { coverLetter: String(coverLetter).trim() } : {}),
          ...(resumeText != null && !resumeUrl ? { notes: resumeText } : {}),
        },
      });

      const safe = {
        id: row.id,
        jobId: row.jobId,
        candidateName: row.candidateName,
        candidateEmail: row.candidateEmail,
        status: row.stage,
        appliedDate: row.appliedDate instanceof Date ? row.appliedDate.toISOString() : row.appliedDate,
        ...(resumeUrl != null ? { resumeUrl } : {}),
      };

      res.status(201).json(successResponse(safe, 'Application received'));
    } catch {
      res.status(500).json(errorResponse('Failed to submit application'));
    }
  };
}
