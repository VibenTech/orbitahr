import { Router } from 'express';
import { body, param } from 'express-validator';
import { DocumentsController } from '../controllers/hrModulesController';
import { authenticateToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const ctrl = new DocumentsController();

router.use(authenticateToken);

router.get('/', ctrl.list.bind(ctrl));

router.post(
  '/',
  body('userId').notEmpty(),
  body('category').notEmpty().trim(),
  body('title').notEmpty().trim(),
  body('fileUrl').notEmpty().trim(),
  validateRequest,
  ctrl.create.bind(ctrl),
);

router.delete('/:id', param('id').notEmpty(), validateRequest, ctrl.remove.bind(ctrl));

export default router;
