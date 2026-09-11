import { Router } from 'express';
import { body, query } from 'express-validator';
import { BiometricController } from '../controllers/biometricController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new BiometricController();

router.use(authenticateToken);

const paginationValidation = [
  query('limit').optional().isInt({ min: 1, max: 200 }),
  query('offset').optional().isInt({ min: 0 }),
];

const biometricWriteValidation = [
  body('name').notEmpty().withMessage('Device name is required'),
  body('serialNumber').notEmpty().withMessage('Device serial number is required'),
];

router.get('/logs', requirePermission('biometric:view'), paginationValidation, validateRequest, controller.logs);
router.get('/', requirePermission('biometric:view'), paginationValidation, validateRequest, controller.list);
router.get('/:id', requirePermission('biometric:view'), controller.getById);

router.post('/', requirePermission('biometric:create'), biometricWriteValidation, validateRequest, controller.create);
router.post('/bulk', requirePermission('biometric:delete'), controller.bulk);
router.patch('/:id', requirePermission('biometric:edit'), controller.update);
router.put('/:id', requirePermission('biometric:edit'), controller.update);
router.delete('/:id', requirePermission('biometric:delete'), controller.remove);

export default router;
