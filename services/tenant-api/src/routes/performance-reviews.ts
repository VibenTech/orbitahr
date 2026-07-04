import { Router } from 'express';
import type { RequestHandler } from 'express';
import { body, param } from 'express-validator';
import { requireFeature } from '@orbitahr/shared-middleware';
import { PerformanceReviewController } from '../controllers/hrModulesController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const ctrl = new PerformanceReviewController();

router.use(authenticateToken);
router.use(requireFeature('performance') as unknown as RequestHandler);

router.get('/cycles', ctrl.listCycles.bind(ctrl));
router.get(
  '/cycles/:cycleId/assignments',
  requirePermission('employees:edit') as unknown as RequestHandler,
  param('cycleId').notEmpty(),
  validateRequest,
  ctrl.listCycleAssignments.bind(ctrl),
);
router.get(
  '/cycles/:cycleId/subjects/:subjectUserId/summary',
  param('cycleId').notEmpty(),
  param('subjectUserId').notEmpty(),
  validateRequest,
  ctrl.getSubject360Summary.bind(ctrl),
);
router.get('/assignments/me', ctrl.listMyAssignments.bind(ctrl));
router.get('/goals', ctrl.listGoals.bind(ctrl));

router.post(
  '/goals',
  body('userId').notEmpty().withMessage('userId is required'),
  body('title').notEmpty().isLength({ min: 1, max: 200 }).trim().withMessage('title is required and must be under 200 chars'),
  body('cycleId').optional({ nullable: true, checkFalsy: true }).isUUID().withMessage('cycleId must be a valid UUID if provided'),
  validateRequest,
  ctrl.createGoal.bind(ctrl),
);

router.patch('/goals/:id', param('id').isUUID().withMessage('id must be a valid UUID'), validateRequest, ctrl.updateGoal.bind(ctrl));
router.delete('/goals/:id', param('id').isUUID().withMessage('id must be a valid UUID'), validateRequest, ctrl.deleteGoal.bind(ctrl));

router.post(
  '/assignments',
  requirePermission('employees:edit') as unknown as RequestHandler,
  body('cycleId').notEmpty(),
  body('subjectUserId').notEmpty(),
  body('reviewerUserId').notEmpty(),
  body('relationship').isIn(['SELF', 'MANAGER', 'PEER', 'DIRECT_REPORT']),
  validateRequest,
  ctrl.createAssignment.bind(ctrl),
);

router.post(
  '/cycles/:cycleId/seed/:subjectUserId',
  param('cycleId').notEmpty(),
  param('subjectUserId').notEmpty(),
  validateRequest,
  requirePermission('employees:edit') as unknown as RequestHandler,
  ctrl.seedAssignments.bind(ctrl),
);

router.post(
  '/peer-nominations',
  body('cycleId').notEmpty(),
  body('reviewerUserId').notEmpty(),
  validateRequest,
  ctrl.nominatePeer.bind(ctrl),
);

router.post(
  '/responses/:assignmentId',
  param('assignmentId').notEmpty(),
  validateRequest,
  ctrl.submitResponse.bind(ctrl),
);

router.get('/rating-scales', requirePermission('employees:edit') as unknown as RequestHandler, ctrl.listScales.bind(ctrl));
router.post(
  '/rating-scales',
  requirePermission('employees:edit') as unknown as RequestHandler,
  body('name').notEmpty().trim(),
  body('levels').notEmpty(),
  validateRequest,
  ctrl.createScale.bind(ctrl),
);

router.post(
  '/cycles',
  requirePermission('employees:edit') as unknown as RequestHandler,
  body('name').notEmpty().trim(),
  body('startsAt').isISO8601(),
  body('endsAt').isISO8601(),
  validateRequest,
  ctrl.createCycle.bind(ctrl),
);

router.patch(
  '/cycles/:id',
  requirePermission('employees:edit') as unknown as RequestHandler,
  param('id').isUUID().withMessage('id must be a valid UUID'),
  validateRequest,
  ctrl.updateCycle.bind(ctrl),
);

export default router;
