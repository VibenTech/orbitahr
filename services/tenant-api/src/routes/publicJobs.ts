import { Router, type RequestHandler } from 'express';
import { requireFeature } from '@worksyncpro/shared-middleware';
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

/** express-rate-limit uses typings that may not match dual @types/express resolutions in the monorepo. */
const readLimit = publicJobsReadLimiter as unknown as RequestHandler;
const docsLimit = publicJobsDocsLimiter as unknown as RequestHandler;
const applyLimit = publicJobsApplyLimiter as unknown as RequestHandler;
const requireRecruitment = requireFeature('recruitment') as unknown as RequestHandler;

router.use(requireRecruitment);

router.get('/v1', docsLimit, ctl.getDocumentation);
router.get('/v1/listings', readLimit, ctl.listPublished);
router.get(
  '/v1/listings/:id',
  [param('id').isUUID().withMessage('Valid job UUID required'), validateRequest],
  readLimit,
  ctl.getPublishedById,
);

router.post(
  '/v1/applications',
  applyLimit,
  [
    body('jobId').isUUID().withMessage('Valid job UUID required'),
    body('candidateName').trim().isLength({ min: 1, max: 200 }).withMessage('Name is required'),
    body('candidateEmail').trim().isEmail().withMessage('Valid email required'),
    body('candidatePhone').optional().isString().isLength({ max: 40 }),
    body('resume').optional().isString().isLength({ max: 500_000 }),
    body('coverLetter').optional().isString().isLength({ max: 50_000 }),
    body('experience').optional().isString().isLength({ max: 20_000 }),
    validateRequest,
  ],
  requireJobBoardApplySecret,
  ctl.submitApplication,
);

export default router;
