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

const jobWriteValidation = [
  body('title').notEmpty().withMessage('Title is required'),
  body('salaryMin').optional().isNumeric(),
  body('salaryMax').optional().isNumeric(),
];

router.get('/', requirePermission('job:view'), paginationValidation, validateRequest, controller.list);
router.get('/:id', requirePermission('job:view'), controller.getById);

router.post('/', requirePermission('job:create'), jobWriteValidation, validateRequest, controller.create);
router.post('/bulk', requirePermission('job:delete'), controller.bulk);
router.patch('/:id', requirePermission('job:edit'), jobWriteValidation, validateRequest, controller.update);
router.put('/:id', requirePermission('job:edit'), jobWriteValidation, validateRequest, controller.update);
router.delete('/:id', requirePermission('job:delete'), controller.remove);

export default router;
