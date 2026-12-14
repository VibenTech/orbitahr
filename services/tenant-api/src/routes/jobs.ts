import { Router } from 'express';
import { body, query } from 'express-validator';
import { JobController } from '../controllers/jobController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new JobController();

router.use(authenticateToken);

const paginationValidation = [
  query('limit').optional().isInt({ min: 1, max: 200 }),
  query('offset').optional().isInt({ min: 0 }),
];

const jobFields = [
  body('salaryMin').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Minimum salary must be zero or more'),
  body('salaryMax').optional({ values: 'falsy' }).isFloat({ min: 0 }).withMessage('Maximum salary must be zero or more'),
  body('openings').optional({ values: 'null' }).isInt({ min: 1 }).withMessage('A job needs at least one opening'),
];
const createValidation = [body('title').trim().notEmpty().withMessage('Title is required'), ...jobFields];
// Closing or archiving a job sends only the status, so the title is checked when it is sent.
const updateValidation = [body('title').optional().trim().notEmpty().withMessage('Title is required'), ...jobFields];

router.get('/', requirePermission('job:view'), paginationValidation, validateRequest, controller.list);
router.get('/:id', requirePermission('job:view'), controller.getById);

router.post('/', requirePermission('job:create'), createValidation, validateRequest, controller.create);
router.post('/bulk', requirePermission('job:delete'), controller.bulk);
router.patch('/:id', requirePermission('job:edit'), updateValidation, validateRequest, controller.update);
router.put('/:id', requirePermission('job:edit'), updateValidation, validateRequest, controller.update);
router.delete('/:id', requirePermission('job:delete'), controller.remove);

export default router;
