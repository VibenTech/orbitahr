import { Router } from 'express';
import { body } from 'express-validator';
import { JobApplicationController } from '../controllers/jobApplicationController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new JobApplicationController();

router.use(authenticateToken);

const applicationWriteValidation = [
  body('jobId').notEmpty().withMessage('jobId is required'),
  body('candidateName').notEmpty().withMessage('candidateName is required'),
  body('candidateEmail').notEmpty().isEmail().withMessage('Valid candidateEmail is required'),
];

router.get('/', requirePermission('job:view'), controller.list);
router.get('/:id', requirePermission('job:view'), controller.getById);

router.post('/', requirePermission('job:edit'), applicationWriteValidation, validateRequest, controller.create);
router.post('/bulk', requirePermission('job:delete'), controller.bulk);
router.patch('/:id', requirePermission('job:edit'), controller.update);
router.put('/:id', requirePermission('job:edit'), controller.update);
router.delete('/:id', requirePermission('job:delete'), controller.remove);

export default router;
