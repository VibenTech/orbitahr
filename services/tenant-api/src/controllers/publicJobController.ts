import type { Request, Response } from 'express';
import { ApplicationStatus } from '@prisma/tenant-client';
import { JobNotAcceptingApplicationsError } from '../errors/scopeErrors';
import { buildPublicJobsIntegrationDoc } from '../doc/publicJobsIntegration';
import { JobService } from '../services/jobService';
import { storageService } from '../services/storageService';
import { getDb } from '../utils/getDb';
import { errorResponse, successResponse } from '../utils/response';
import { publicServerErrorMessage } from '../utils/publicError';

const jobService = new JobService();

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
      const items = await jobService.getPublicPublishedJobs(getDb(req));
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
      const job = await jobService.getPublicPublishedJobById(id, getDb(req));
      if (!job) {
        res.status(404).json(errorResponse('Job not found or not accepting public listings'));
        return;
      }
      res.status(200).json(successResponse(job, 'Job'));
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
        experience,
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
          res.status(500).json(errorResponse(publicServerErrorMessage(e, 'Failed to store resume file')));
          return;
        }
        if (!resumeText) {
          resumeText = `Uploaded resume: ${file.originalname}`;
        }
      }

      const duplicate = await getDb(req).jobApplication.findFirst({
        where: { jobId, candidateEmail: email },
      });
      if (duplicate) {
        res.status(409).json(errorResponse('You have already applied for this position'));
        return;
      }

      let row;
      try {
        row = await jobService.createJobApplication(
        {
          jobId,
          candidateName: name,
          candidateEmail: email,
          ...(candidatePhone != null && String(candidatePhone).trim() !== ''
            ? { candidatePhone: String(candidatePhone).trim() }
            : {}),
          ...(resumeText != null ? { resume: resumeText } : {}),
          ...(resumeUrl != null ? { resumeUrl } : {}),
          ...(coverLetter != null && String(coverLetter).trim() !== '' ? { coverLetter: String(coverLetter).trim() } : {}),
          ...(experience != null && String(experience).trim() !== '' ? { experience: String(experience).trim() } : {}),
          status: ApplicationStatus.APPLIED,
        },
        getDb(req),
        { requirePublicListing: true },
      );
      } catch (e) {
        if (e instanceof JobNotAcceptingApplicationsError) {
          res.status(404).json(errorResponse(e.message));
          return;
        }
        throw e;
      }

      const safe = {
        id: row.id,
        jobId: row.jobId,
        candidateName: row.candidateName,
        candidateEmail: row.candidateEmail,
        status: row.status,
        appliedDate: row.appliedDate instanceof Date ? row.appliedDate.toISOString() : row.appliedDate,
        ...(resumeUrl != null ? { resumeUrl } : {}),
      };

      res.status(201).json(successResponse(safe, 'Application received'));
    } catch {
      res.status(500).json(errorResponse('Failed to submit application'));
    }
  };
}
