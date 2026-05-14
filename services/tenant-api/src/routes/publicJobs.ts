import { Router } from 'express';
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

router.use(requireFeature('recruitment'));

router.get('/v1', publicJobsDocsLimiter, ctl.getDocumentation);
router.get('/v1/listings', publicJobsReadLimiter, ctl.listPublished);
router.get(
  '/v1/listings/:id',
  [param('id').isUUID().withMessage('Valid job UUID required'), validateRequest],
  publicJobsReadLimiter,
  ctl.getPublishedById,
);

router.post(
  '/v1/applications',
  publicJobsApplyLimiter,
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
