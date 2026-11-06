import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { config } from '../config/server';
import multer from 'multer';
import { requireFeature } from '@orbitahr/shared-middleware';
import { body, param } from 'express-validator';
import { PublicJobController } from '../controllers/publicJobController';
import { requireJobBoardApplySecret } from '../middleware/jobBoardApplySecret';
import {
  publicJobsApplyLimiter,
  publicJobsDocsLimiter,
  publicJobsReadLimiter,
} from '../middleware/rateLimitsPublicJobs';
import { validateRequest } from '../middleware/validation';

const router = Router();
const ctl = new PublicJobController();

const ALLOWED_RESUME_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const resumeUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadFileSizeBytes },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_RESUME_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(null, false);
    }
  },
});

/** JSON and multipart both POST here — run multer only for multipart so fields populate `req.body`. */
function maybeResumeUpload(req: Request, res: Response, next: NextFunction): void {
  const ct = req.get('content-type') ?? '';
  if (ct.toLowerCase().includes('multipart/form-data')) {
    resumeUpload.single('resumeFile')(req, res, (err: unknown) => {
      if (err) {
        const message =
          err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === 'LIMIT_FILE_SIZE'
            ? 'Resume file exceeds 10 MB limit'
            : err instanceof Error
              ? err.message
              : 'Upload error';
        res.status(400).json({ success: false, message });
        return;
      }
      next();
    });
    return;
  }
  next();
}

/** express-rate-limit uses typings that may not match dual @types/express resolutions in the monorepo. */
const readLimit = publicJobsReadLimiter as unknown as RequestHandler;
const docsLimit = publicJobsDocsLimiter as unknown as RequestHandler;
const applyLimit = publicJobsApplyLimiter as unknown as RequestHandler;
const requireRecruitment = requireFeature('recruitment') as unknown as RequestHandler;

router.use(requireRecruitment);

/** Bypass tenant resolver Redis cache for suspension: suspended workspaces must not expose public job APIs (SEC-008). */
router.use((req, res, next) => {
  if (!req.tenant?.isActive) {
    res.status(403).json({ success: false, message: 'Workspace is not available' });
    return;
  }
  next();
});

router.get('/v1', docsLimit, ctl.getDocumentation);
router.get('/v1/listings', readLimit, ctl.listPublished);
router.get(
  '/v1/listings/:id',
  [param('id').matches(/^[A-Za-z0-9_-]{1,64}$/).withMessage('Valid job id required'), validateRequest],
  readLimit,
  ctl.getPublishedById,
);

router.post(
  '/v1/applications',
  applyLimit,
  // Authenticate the integration BEFORE parsing a multipart upload or echoing
  // validation details — an unauthenticated caller used to get both.
  requireJobBoardApplySecret,
  maybeResumeUpload,
  [
    body('jobId').matches(/^[A-Za-z0-9_-]{1,64}$/).withMessage('Valid job id required'),
    body('candidateName').trim().isLength({ min: 1, max: 200 }).withMessage('Name is required'),
    body('candidateEmail').trim().isEmail().withMessage('Valid email required'),
    body('candidatePhone').optional().isString().isLength({ max: 40 }),
    body('resume').optional().isString().isLength({ max: 10_000 }),
    body('coverLetter').optional().isString().isLength({ max: 10_000 }),
    body('experience').optional().isString().isLength({ max: 20_000 }),
    validateRequest,
  ],
  ctl.submitApplication,
);

export default router;
