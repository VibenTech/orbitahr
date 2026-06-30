import { Router } from 'express'
import { JobController } from '../controllers/jobController'
import { authenticateToken, requirePermission } from '../middleware/auth'
import { validateRequest } from '../middleware/validation'
import { body, param, query } from 'express-validator'

const router = Router()
const jobController = new JobController()

// Apply authentication middleware to all routes
router.use(authenticateToken)

// Job CRUD routes
router.post(
  '/',
  requirePermission('jobs:create'),
  [
    body('title').notEmpty().withMessage('Title is required'),
    body('description').notEmpty().withMessage('Description is required'),
    body('department').notEmpty().withMessage('Department is required'),
    body('type').isIn(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'FREELANCE']).withMessage('Invalid job type'),
    body('salaryMin').optional().isNumeric().withMessage('Salary min must be a number'),
    body('salaryMax').optional().isNumeric().withMessage('Salary max must be a number'),
    body('status').optional().isIn(['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED']).withMessage('Invalid job status'),
    body('experienceLevel').optional().isString(),
    body('isRemote').optional().isBoolean(),
    body('isActive').optional().isBoolean(),
  ],
  validateRequest,
  jobController.createJob
)

router.get(
  '/',
  requirePermission('jobs:view'),
  [
    query('status').optional().isIn(['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED']).withMessage('Invalid job status'),
    query('department').optional().isString(),
    query('type').optional().isIn(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'FREELANCE']).withMessage('Invalid job type'),
    query('isActive').optional().isBoolean(),
  ],
  validateRequest,
  jobController.getJobs
)

// Utility routes must be registered before /:id so they are not treated as job IDs.
router.get('/interviewers/eligible', requirePermission('jobs:view'), jobController.getEligibleInterviewers)
router.get('/stats/overview', requirePermission('jobs:view'), jobController.getJobStats)

// Collection routes must be registered before /:id so fixed paths are not treated as job IDs.
router.post(
  '/applications',
  requirePermission('jobs:edit'),
  [
    body('jobId').isUUID().withMessage('Invalid job ID'),
    body('candidateName').notEmpty().withMessage('Candidate name is required'),
    body('candidateEmail').isEmail().withMessage('Valid email is required'),
    body('candidatePhone').optional().isString(),
    body('resume').optional().isString(),
    body('resumeUrl').optional().isString().isLength({ max: 2048 }),
    body('coverLetter').optional().isString(),
    body('experience').optional().isString(),
    body('status').optional().isIn(['APPLIED', 'REVIEWED', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'INTERVIEWED', 'OFFERED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN']).withMessage('Invalid application status'),
    body('rating').optional().isFloat({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('notes').optional().isString(),
  ],
  validateRequest,
  jobController.createJobApplication
)

router.put(
  '/applications/:id',
  requirePermission('jobs:edit'),
  [
    param('id').isUUID().withMessage('Invalid application ID'),
    body('candidateName').optional().notEmpty().withMessage('Candidate name cannot be empty'),
    body('candidateEmail').optional().isEmail().withMessage('Valid email is required'),
    body('candidatePhone').optional().isString(),
    body('resume').optional().isString(),
    body('resumeUrl').optional().isString().isLength({ max: 2048 }),
    body('coverLetter').optional().isString(),
    body('experience').optional().isString(),
    body('status').optional().isIn(['APPLIED', 'REVIEWED', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'INTERVIEWED', 'OFFERED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN']).withMessage('Invalid application status'),
    body('rating').optional().isFloat({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('notes').optional().isString(),
    body('rejectionReason').optional().isString(),
  ],
  validateRequest,
  jobController.updateJobApplication
)

router.post(
  '/interviews',
  requirePermission('jobs:edit'),
  [
    body('jobId').isUUID().withMessage('Invalid job ID'),
    body('applicationId').isUUID().withMessage('Invalid application ID'),
    body('scheduledDate').isISO8601().withMessage('Valid scheduled date is required'),
    body('scheduledTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid time format (HH:MM) is required'),
    body('type').isIn(['PHONE', 'VIDEO', 'IN_PERSON', 'TECHNICAL', 'HR', 'FINAL']).withMessage('Invalid interview type'),
    body('status').optional().isIn(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'RESCHEDULED', 'NO_SHOW']).withMessage('Invalid interview status'),
    body('interviewer').notEmpty().withMessage('Interviewer name is required'),
    body('interviewerId').optional().isUUID().withMessage('Invalid interviewer ID'),
    body('location').optional().isString(),
    body('meetingLink').optional().isURL().withMessage('Valid meeting link is required'),
    body('notes').optional().isString(),
    body('feedback').optional().isString(),
    body('rating').optional().isFloat({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('duration').optional().isInt({ min: 15, max: 480 }).withMessage('Duration must be between 15 and 480 minutes'),
  ],
  validateRequest,
  jobController.createInterview
)

router.get(
  '/interviews',
  requirePermission('jobs:view'),
  [
    query('status').optional().isIn(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'RESCHEDULED', 'NO_SHOW']).withMessage('Invalid interview status'),
    query('interviewerId').optional().isUUID().withMessage('Invalid interviewer ID'),
    query('jobId').optional().isUUID().withMessage('Invalid job ID'),
  ],
  validateRequest,
  jobController.getInterviews
)

router.put(
  '/interviews/:id',
  requirePermission('jobs:edit'),
  [
    param('id').isUUID().withMessage('Invalid interview ID'),
    body('scheduledDate').optional().isISO8601().withMessage('Valid scheduled date is required'),
    body('scheduledTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Valid time format (HH:MM) is required'),
    body('type').optional().isIn(['PHONE', 'VIDEO', 'IN_PERSON', 'TECHNICAL', 'HR', 'FINAL']).withMessage('Invalid interview type'),
    body('status').optional().isIn(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'RESCHEDULED', 'NO_SHOW']).withMessage('Invalid interview status'),
    body('interviewer').optional().notEmpty().withMessage('Interviewer name cannot be empty'),
    body('interviewerId').optional().isUUID().withMessage('Invalid interviewer ID'),
    body('location').optional().isString(),
    body('meetingLink').optional().isURL().withMessage('Valid meeting link is required'),
    body('notes').optional().isString(),
    body('feedback').optional().isString(),
    body('rating').optional().isFloat({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('duration').optional().isInt({ min: 15, max: 480 }).withMessage('Duration must be between 15 and 480 minutes'),
  ],
  validateRequest,
  jobController.updateInterview
)

router.delete(
  '/interviews/:id',
  requirePermission('jobs:edit'),
  [
    param('id').isUUID().withMessage('Invalid interview ID'),
  ],
  validateRequest,
  jobController.deleteInterview
)

router.get(
  '/:id',
  requirePermission('jobs:view'),
  [
    param('id').isUUID().withMessage('Invalid job ID'),
  ],
  validateRequest,
  jobController.getJobById
)

router.put(
  '/:id',
  requirePermission('jobs:edit'),
  [
    param('id').isUUID().withMessage('Invalid job ID'),
    body('title').optional().notEmpty().withMessage('Title cannot be empty'),
    body('description').optional().notEmpty().withMessage('Description cannot be empty'),
    body('department').optional().notEmpty().withMessage('Department cannot be empty'),
    body('type').optional().isIn(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'FREELANCE']).withMessage('Invalid job type'),
    body('salaryMin').optional().isNumeric().withMessage('Salary min must be a number'),
    body('salaryMax').optional().isNumeric().withMessage('Salary max must be a number'),
    body('status').optional().isIn(['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED']).withMessage('Invalid job status'),
    body('experienceLevel').optional().isString(),
    body('isRemote').optional().isBoolean(),
    body('isActive').optional().isBoolean(),
  ],
  validateRequest,
  jobController.updateJob
)

router.delete(
  '/:id',
  requirePermission('jobs:delete'),
  [
    param('id').isUUID().withMessage('Invalid job ID'),
  ],
  validateRequest,
  jobController.deleteJob
)

router.get(
  '/:jobId/applications',
  requirePermission('jobs:view'),
  [
    param('jobId').isUUID().withMessage('Invalid job ID'),
    query('status').optional().isIn(['APPLIED', 'REVIEWED', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'INTERVIEWED', 'OFFERED', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'HIRED']).withMessage('Invalid application status'),
  ],
  validateRequest,
  jobController.getJobApplications
)

// Offer routes — must come after /applications to avoid route conflicts
router.get(
  '/applications/:id/offer',
  requirePermission('jobs:view'),
  [param('id').isUUID().withMessage('Invalid application ID')],
  validateRequest,
  jobController.getOffer
)

router.post(
  '/applications/:id/offer',
  requirePermission('jobs:edit'),
  [
    param('id').isUUID().withMessage('Invalid application ID'),
    body('salary').isFloat({ min: 0 }).withMessage('Salary must be a positive number'),
    body('joiningDate').isISO8601().withMessage('Valid joining date is required'),
    body('position').notEmpty().withMessage('Position is required'),
    body('department').notEmpty().withMessage('Department is required'),
    body('managerId').optional().isUUID().withMessage('Invalid manager ID'),
    body('expiryDate').isISO8601().withMessage('Valid expiry date is required'),
    body('notes').optional().isString(),
  ],
  validateRequest,
  jobController.createOffer
)

router.put(
  '/applications/:id/offer/status',
  requirePermission('jobs:edit'),
  [
    param('id').isUUID().withMessage('Invalid application ID'),
    body('status').isIn(['APPROVED', 'REJECTED', 'ACCEPTED', 'DECLINED']).withMessage('Invalid offer status'),
    body('notes').optional().isString(),
  ],
  validateRequest,
  jobController.updateOfferStatus
)

// Hire candidate route
router.post(
  '/applications/:id/hire',
  requirePermission('jobs:edit'),
  [
    param('id').isUUID().withMessage('Invalid application ID'),
    body('joiningDate').isISO8601().withMessage('Valid joining date is required'),
    body('departmentId').optional().isUUID().withMessage('Invalid department ID'),
    body('positionId').optional().isUUID().withMessage('Invalid position ID'),
    body('managerId').optional().isUUID().withMessage('Invalid manager ID'),
    body('salary').optional().isFloat({ min: 0 }).withMessage('Salary must be a positive number'),
    body('accountMode').isIn(['INVITE', 'DIRECT']).withMessage('Account mode must be INVITE or DIRECT'),
    body('password').optional().isString().isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('initiateOnboarding').optional().isBoolean(),
    body('assetIds').optional().isArray(),
    body('assetIds.*').optional().isUUID().withMessage('Each asset ID must be a valid UUID'),
    body('sendAnnouncement').optional().isBoolean(),
    body('sendWelcomeEmail').optional().isBoolean(),
  ],
  validateRequest,
  jobController.hireCandidate
)

export default router
