import { Router, type RequestHandler } from 'express';
import { body } from 'express-validator';
import { EmployeeController } from '../controllers/employeeController';
import { authenticateToken, requirePermission, requireAnyPermission } from '../middleware/auth';
import { validateRequest, validateSetPassword } from '../middleware/validation';
import { sensitiveLimiter as sensitiveLimiterRaw } from '../middleware/rateLimiting';

// Version-mismatched express types between the limiter and this router — the
// repo casts limiters at their use sites (see routes/auth.ts).
const sensitiveLimiter = sensitiveLimiterRaw as unknown as RequestHandler;

const router = Router();
const controller = new EmployeeController();

router.use(authenticateToken);

/* Body rules. Create requires the core identity fields; update patches a subset,
   so the same rules are re-built as optional there. Each rule is produced by a
   factory rather than shared — an express-validator chain is a mutable object,
   so a single `.optional()` on a shared chain would relax create as well.

   Format is enforced on both paths, so an API caller bypassing the wizard can't
   store a garbage email, an unparseable date, or a negative salary. */
const PHONE_RE = /^[+()\-.\s\d]{7,20}$/;

const nameRule = (field: 'firstName' | 'lastName', label: string) =>
  body(field).isString().withMessage(`${label} is required`).bail().trim().notEmpty().withMessage(`${label} is required`);
const emailRule = () => body('email').isEmail().withMessage('A valid email address is required');
const phoneRule = () =>
  body('phone').isString().withMessage('Phone number is required').bail().trim().matches(PHONE_RE)
    .withMessage('Phone must be 7–20 characters using digits, spaces, and + ( ) - .');
// Salary is optional on both paths — an employee without one (e.g. an
// owner/CEO paid outside the system) is simply skipped by payroll runs.
// `values: 'falsy'` also lets an update send null/'' to clear an existing
// salary (0 skips format validation here, but the service still accepts it).
const salaryRule = () =>
  body('salary').optional({ values: 'falsy' })
    .isFloat({ min: 0 }).withMessage('Salary must be a number and cannot be negative');

const DATE_FIELDS: [string, string][] = [
  ['startDate', 'Start date'],
  ['hireDate', 'Hire date'],
  ['endDate', 'End date'],
  ['dateOfBirth', 'Date of birth'],
  ['probationEndDate', 'Probation end date'],
  ['contractEndDate', 'Contract end date'],
];
const dateRules = () =>
  DATE_FIELDS.map(([field, label]) =>
    body(field).optional({ values: 'falsy' }).isISO8601().withMessage(`${label} must be a valid date`),
  );

const validateCreateEmployee = [
  nameRule('firstName', 'First name'),
  nameRule('lastName', 'Last name'),
  emailRule(),
  phoneRule(),
  salaryRule(),          // already optional — see salaryRule()
  ...dateRules(),
  validateRequest,
];

const validateUpdateEmployee = [
  nameRule('firstName', 'First name').optional(),
  nameRule('lastName', 'Last name').optional(),
  emailRule().optional(),
  phoneRule().optional(),
  salaryRule(),          // already optional — see salaryRule()
  ...dateRules(),
  validateRequest,
];

// Read — row visibility is additionally scoped (all/team/own) in the service.
router.get('/', requireAnyPermission(['employee:view', 'team:view', 'org-chart:view']), controller.list);
router.get('/:id', requireAnyPermission(['employee:view', 'team:view', 'org-chart:view']), controller.getById);

// Write
// Account-creating and credential endpoints are throttled harder than the
// general bucket — they mint logins / set passwords.
router.post('/', sensitiveLimiter, requirePermission('employee:create'), validateCreateEmployee, controller.create);
router.post('/import', sensitiveLimiter, requirePermission('employee:create'), controller.import);
// delete | archive | restore — the controller re-checks the specific permission
// per action (archive/restore need employee:edit, delete needs employee:delete).
router.post('/bulk', requireAnyPermission(['employee:edit', 'employee:delete']), controller.bulk);
router.post('/:id/duplicate', requirePermission('employee:create'), controller.duplicate);
router.post('/:id/set-password', sensitiveLimiter, requirePermission('employee:edit'), validateSetPassword, controller.setPassword);
router.patch('/:id', requirePermission('employee:edit'), validateUpdateEmployee, controller.update);
router.put('/:id', requirePermission('employee:edit'), validateUpdateEmployee, controller.update);
router.delete('/:id', requirePermission('employee:delete'), controller.remove);

export default router;
