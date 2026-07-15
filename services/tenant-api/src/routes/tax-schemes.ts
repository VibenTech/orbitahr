import { Router } from 'express';
import { body } from 'express-validator';
import { TaxSchemeController } from '../controllers/taxSchemeController';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';

const router = Router();
const controller = new TaxSchemeController();

router.use(authenticateToken);

// Bracket bounds/rates are turned into integer cents and percentages; a
// non-numeric field would corrupt the tax table. The service already checks
// ordering (upperBound > lowerBound) — this adds the type/range guard.
const bracketItemRules = [
  body('brackets').optional().isArray().withMessage('brackets must be an array'),
  body('brackets.*.lowerBound').isFloat({ min: 0 }).withMessage('bracket lowerBound must be a non-negative number'),
  body('brackets.*.upperBound').optional({ nullable: true }).isFloat({ min: 0 }).withMessage('bracket upperBound must be a number or null'),
  body('brackets.*.ratePercent').isFloat({ min: 0, max: 100 }).withMessage('bracket ratePercent must be between 0 and 100'),
  body('brackets.*.exemption').optional().isFloat({ min: 0 }).withMessage('bracket exemption must be a non-negative number'),
];
const validateCreate = [
  body('name').isString().trim().notEmpty().withMessage('Name is required'),
  body('description').optional({ nullable: true }).isString(),
  ...bracketItemRules,
  validateRequest,
];
const validateUpdate = [
  body('name').optional().isString().trim().notEmpty().withMessage('Name cannot be empty'),
  body('description').optional({ nullable: true }).isString(),
  ...bracketItemRules,
  validateRequest,
];
const validateSetBrackets = [
  body('brackets').isArray().withMessage('brackets must be an array'),
  body('brackets.*.lowerBound').isFloat({ min: 0 }).withMessage('bracket lowerBound must be a non-negative number'),
  body('brackets.*.upperBound').optional({ nullable: true }).isFloat({ min: 0 }).withMessage('bracket upperBound must be a number or null'),
  body('brackets.*.ratePercent').isFloat({ min: 0, max: 100 }).withMessage('bracket ratePercent must be between 0 and 100'),
  body('brackets.*.exemption').optional().isFloat({ min: 0 }).withMessage('bracket exemption must be a non-negative number'),
  validateRequest,
];

router.get('/', requirePermission('payroll:view'), controller.list);
router.get('/:id', requirePermission('payroll:view'), controller.getById);

router.post('/', requirePermission('payroll:edit'), validateCreate, controller.create);
router.patch('/:id', requirePermission('payroll:edit'), validateUpdate, controller.update);
router.put('/:id', requirePermission('payroll:edit'), validateUpdate, controller.update);
router.put('/:id/brackets', requirePermission('payroll:edit'), validateSetBrackets, controller.setBrackets);
router.delete('/:id', requirePermission('payroll:delete'), controller.remove);

export default router;
