import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { checkUserLimit } from '@orbitahr/shared-middleware';
import { EmployeeController } from '../controllers/employeeController';
import { authenticateToken, requireAdmin, requireHR, requirePermission, requireRole, requireSelfOrManagerAccess } from '../middleware/auth';
import { UserRole } from '../types';
import { body, param, query } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';
import { getDb } from '../utils/getDb';

const PERM_MANAGE_ADMIN = 'manage_admin_users';

/** Returns true if the requester is ADMIN or holds the manage_admin_users permission. */
function canManageAdmin(req: Parameters<RequestHandler>[0]): boolean {
  return req.user?.role === UserRole.ADMIN || (req.userPermissions?.includes(PERM_MANAGE_ADMIN) ?? false);
}

/** Block creating an employee with role ADMIN unless the requester can manage admins. */
const blockCreatingAdminEmployee: RequestHandler = (req, res, next) => {
  if (req.body.role === 'ADMIN' && !canManageAdmin(req)) {
    res.status(403).json({ success: false, message: 'You do not have permission to create an employee with the ADMIN role.' });
    return;
  }
  next();
};

/** Block changing a role TO ADMIN (or FROM ADMIN) unless the requester can manage admins. */
const blockAdminRoleChange: RequestHandler = (req, res, next) => {
  if (req.body.role === 'ADMIN' && !canManageAdmin(req)) {
    res.status(403).json({ success: false, message: 'You do not have permission to assign the ADMIN role.' });
    return;
  }
  next();
};

/** Block editing an employee whose current role is ADMIN unless the requester can manage admins. */
const blockEditingAdminEmployee: RequestHandler = async (req, res, next) => {
  if (canManageAdmin(req)) { next(); return; }
  try {
    const target = await getDb(req).user.findUnique({ where: { id: req.params['id'] as string }, select: { role: true } });
    if (target?.role === 'ADMIN') {
      res.status(403).json({ success: false, message: 'You do not have permission to edit an employee with the ADMIN role.' });
      return;
    }
  } catch {
    res.status(500).json({ success: false, message: 'Internal server error' });
    return;
  }
  next();
};

/** Block deleting an employee whose current role is ADMIN unless the requester can manage admins. */
const blockDeletingAdminEmployee: RequestHandler = async (req, res, next) => {
  if (canManageAdmin(req)) { next(); return; }
  try {
    const target = await getDb(req).user.findUnique({ where: { id: req.params['id'] as string }, select: { role: true } });
    if (target?.role === 'ADMIN') {
      res.status(403).json({ success: false, message: 'You do not have permission to delete an employee with the ADMIN role.' });
      return;
    }
  } catch {
    res.status(500).json({ success: false, message: 'Internal server error' });
    return;
  }
  next();
};

const router = Router();
const employeeController = new EmployeeController();
const enforceSeatLimit = checkUserLimit as unknown as RequestHandler;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
});

/**
 * @swagger
 * tags:
 *   name: Employees
 *   description: Employee management endpoints
 */

router.post(
  '/import',
  authenticateToken,
  requirePermission('employees:create') as any,
  upload.single('file'),
  employeeController.importEmployees,
);

// Validation middleware
const validateCreateEmployee = [
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('firstName').notEmpty().trim().withMessage('First name is required'),
  body('lastName').notEmpty().trim().withMessage('Last name is required'),
  body('role').isIn(['ADMIN', 'MANAGER', 'HR', 'EMPLOYEE']).withMessage('Valid role is required'),
  body('hireDate').isISO8601().withMessage('Valid hire date is required'),
  body('dateOfBirth').optional().isISO8601().withMessage('Valid date of birth is required'),
  body('phone').optional().isMobilePhone('any').withMessage('Valid phone number is required'),
  body('jobType').optional().isIn(['ONSITE', 'REMOTE', 'HYBRID']).withMessage('Valid job type is required'),
  body('employmentType')
    .optional()
    .isIn(['FULL_TIME', 'PART_TIME', 'CONTRACTOR', 'INTERN'])
    .withMessage('Valid employment type is required'),
  body('workingHours').optional().isInt({ min: 1, max: 80 }).withMessage('Working hours must be between 1 and 80'),
  body('currencyId').optional({ nullable: true, checkFalsy: true }).isUUID().withMessage('currencyId must be a valid UUID'),
  body('biometricId').optional({ nullable: true }).isString().trim().withMessage('biometricId must be a string'),
  body('avatarUrl').optional({ nullable: true }).isString().trim().withMessage('avatarUrl must be a string'),
  validateRequest
];

const validateUpdateEmployee = [
  body('firstName').optional({ nullable: true, checkFalsy: true }).isString().trim().notEmpty().withMessage('First name cannot be empty'),
  body('lastName').optional({ nullable: true, checkFalsy: true }).isString().trim().notEmpty().withMessage('Last name cannot be empty'),
  body('email').optional().isEmail().withMessage('Valid email address is required'),
  body('role').optional().isIn(['ADMIN', 'MANAGER', 'HR', 'EMPLOYEE']).withMessage('Valid role is required'),
  body('dateOfBirth').optional({ nullable: true, checkFalsy: true }).isString().withMessage('Valid date of birth is required'),
  body('phone').optional({ nullable: true, checkFalsy: true }).isString().withMessage('Valid phone number is required'),
  body('departmentId').optional({ nullable: true, checkFalsy: true }).isUUID().withMessage('departmentId must be a valid UUID'),
  body('positionId').optional({ nullable: true, checkFalsy: true }).isUUID().withMessage('positionId must be a valid UUID'),
  body('managerId').optional({ nullable: true, checkFalsy: true }).isUUID().withMessage('managerId must be a valid UUID'),
  body('jobType').optional().isIn(['ONSITE', 'REMOTE', 'HYBRID']).withMessage('Valid job type is required'),
  body('employmentType').optional().isIn(['FULL_TIME', 'PART_TIME', 'CONTRACTOR', 'INTERN']).withMessage('Valid employment type is required'),
  body('workingHours').optional().isInt({ min: 1, max: 80 }).withMessage('Working hours must be between 1 and 80'),
  body('basicSalary').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }).withMessage('basicSalary must be a non-negative number'),
  body('salary').optional({ nullable: true, checkFalsy: true }).isFloat({ min: 0 }).withMessage('salary must be a non-negative number'),
  body('currencyId').optional({ nullable: true, checkFalsy: true }).isUUID().withMessage('currencyId must be a valid UUID'),
  body('biometricId').optional({ nullable: true }).isString().trim().withMessage('biometricId must be a string'),
  body('avatarUrl').optional({ nullable: true }).isString().trim().withMessage('avatarUrl must be a string'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  body('allowances').optional().isArray().withMessage('Allowances must be an array'),
  body('allowances.*.name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Allowance name is required and must be less than 100 characters'),
  body('allowances.*.amount').optional().isFloat({ min: 0 }).withMessage('Allowance amount must be a positive number'),
  validateRequest
];

const validateEmployeeId = [
  param('id').isUUID().withMessage('Employee ID must be a valid UUID'),
  validateRequest
];

router.get('/', authenticateToken, requirePermission('employees:view'), employeeController.getEmployees);

router.get('/departments', authenticateToken, employeeController.getDepartments);

/**
 * @swagger
 * /api/employees/managers:
 *   get:
 *     summary: Get all managers
 *     tags: [Employees]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Managers retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Managers retrieved successfully
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       firstName:
 *                         type: string
 *                       lastName:
 *                         type: string
 *                       email:
 *                         type: string
 *                       role:
 *                         type: string
 *                       department:
 *                         type: object
 *                         properties:
 *                           id:
 *                             type: string
 *                           name:
 *                             type: string
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/managers', authenticateToken, employeeController.getManagers);
router.get('/export', authenticateToken, requirePermission('employees:view'), employeeController.exportEmployees);
router.put('/me/profile', authenticateToken, [
  body('phone').optional({ nullable: true, checkFalsy: true }).isString(),
  body('address').optional({ nullable: true, checkFalsy: true }).isString(),
  body('city').optional({ nullable: true, checkFalsy: true }).isString(),
  body('country').optional({ nullable: true, checkFalsy: true }).isString(),
  body('emergencyContactName').optional({ nullable: true, checkFalsy: true }).isString(),
  body('emergencyContactPhone').optional({ nullable: true, checkFalsy: true }).isString(),
  body('emergencyContactRelation').optional({ nullable: true, checkFalsy: true }).isString(),
  validateRequest
], employeeController.updateMyProfile);

 * @swagger
  * /api/employees / { id }:
 * get:
 * summary: Get employee by ID
  * tags: [Employees]
    * security:
 * - bearerAuth: []
  * parameters:
 * - in: path
  * name: id
    * required: true
      * schema:
 * type: string
  * description: Employee ID
    * responses:
 * 200:
 * description: Employee retrieved successfully
  * content:
 * application / json:
 * schema:
 * type: object
  * properties:
 * success:
 * type: boolean
  * example: true
    * message:
 * type: string
  * example: Employee retrieved successfully
    * data:
 * $ref: '#/components/schemas/User'
  * 401:
 * description: Unauthorized
  * content:
 * application / json:
 * schema:
 * $ref: '#/components/schemas/Error'
  * 404:
 * description: Employee not found
  * content:
 * application / json:
 * schema:
 * $ref: '#/components/schemas/Error'
  */
router.get(
  '/org-chart',
  authenticateToken,
  requireRole([UserRole.ADMIN, UserRole.HR, UserRole.MANAGER]) as unknown as RequestHandler,
  employeeController.getOrgChart,
);

// Static path before /:id — otherwise "upcoming-celebrations" is treated as an employee id
router.get('/upcoming-celebrations', authenticateToken, async (req, res) => {
  try {
    const db = req.db as any;
    const days = Math.min(90, parseInt(req.query.days as string) || 30);
    const users = await db.user.findMany({
      where: {
        isActive: true,
      },
      select: { id: true, firstName: true, lastName: true, avatarUrl: true, dateOfBirth: true, hireDate: true, department: { select: { name: true } } },
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const results: { id: string; name: string; avatarUrl: string | null; dept: string | null; type: 'birthday' | 'anniversary'; years: number | null; date: string; daysAway: number }[] = [];

    for (const u of users) {
      const checkDate = (d: Date, type: 'birthday' | 'anniversary') => {
        const thisYear = new Date(today.getFullYear(), d.getMonth(), d.getDate());
        const nextYear = new Date(today.getFullYear() + 1, d.getMonth(), d.getDate());
        const candidate = thisYear >= today ? thisYear : nextYear;
        const diff = Math.round((candidate.getTime() - today.getTime()) / 86400000);
        if (diff >= 0 && diff <= days) {
          const years = type === 'anniversary' ? candidate.getFullYear() - new Date(d).getFullYear() : null;
          // Skip anniversaries for employees who haven't completed their first year yet
          if (type === 'anniversary' && (years === null || years < 1)) return;
          results.push({ id: u.id, name: `${u.firstName} ${u.lastName}`, avatarUrl: u.avatarUrl ?? null, dept: u.department?.name ?? null, type, years, date: candidate.toISOString().slice(0, 10), daysAway: diff });
        }
      };
      if (u.dateOfBirth) checkDate(new Date(u.dateOfBirth), 'birthday');
      if (u.hireDate) checkDate(new Date(u.hireDate), 'anniversary');
    }

    results.sort((a, b) => a.daysAway - b.daysAway);
    res.json({ success: true, data: results });
  } catch (e) {
    res.status(500).json({
      success: false,
      message: publicServerErrorMessage(e, 'Failed to fetch celebrations'),
    });
  }
});

router.get('/:id', authenticateToken, requireSelfOrManagerAccess, validateEmployeeId, employeeController.getEmployeeById);

/**
 * @swagger
 * /api/employees/{id}:
 *   put:
 *     summary: Update employee
 *     tags: [Employees]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Employee ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               firstName:
 *                 type: string
 *                 example: John
 *               lastName:
 *                 type: string
 *                 example: Doe
 *               role:
 *                 type: string
 *                 enum: [ADMIN, MANAGER, HR, EMPLOYEE]
 *                 example: EMPLOYEE
 *               departmentId:
 *                 type: string
 *                 example: dept-123
 *               position:
 *                 type: string
 *                 example: Senior Software Developer
 *               phone:
 *                 type: string
 *                 example: +1234567890
 *               address:
 *                 type: string
 *                 example: 123 Main St, City, State
 *               dateOfBirth:
 *                 type: string
 *                 format: date
 *                 example: 1990-01-01
 *               managerId:
 *                 type: string
 *                 example: manager-123
 *               isActive:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       200:
 *         description: Employee updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Employee updated successfully
 *                 data:
 *                   $ref: '#/components/schemas/User'
 *       400:
 *         description: Invalid input data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Employee not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/:id', authenticateToken, requirePermission('employees:edit'), validateEmployeeId, validateUpdateEmployee, blockEditingAdminEmployee, blockAdminRoleChange, employeeController.updateEmployee);

/**
 * @swagger
 * /api/employees/{id}:
 *   delete:
 *     summary: Delete employee (soft delete)
 *     tags: [Employees]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Employee ID
 *     responses:
 *       200:
 *         description: Employee deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: Employee deleted successfully
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       403:
 *         description: Forbidden - HR role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Employee not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete('/:id', authenticateToken, requirePermission('employees:delete'), validateEmployeeId, blockDeletingAdminEmployee, employeeController.deleteEmployee);

// ── Salary Allowances ────────────────────────────────────────────────────────

const validateAllowanceId = [
  param('allowanceId').isLength({ min: 1 }).withMessage('Valid allowance ID is required'),
  validateRequest,
];

const validateAllowanceBody = [
  body('name').notEmpty().trim().isLength({ min: 1, max: 100 }).withMessage('Allowance name is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be a non-negative number'),
  validateRequest,
];

const validateAllowanceUpdate = [
  body('name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Name must not be empty'),
  body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a non-negative number'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  validateRequest,
];

router.get('/:id/allowances', authenticateToken, requirePermission('employees:view'), validateEmployeeId, employeeController.getAllowances);
router.post('/:id/allowances', authenticateToken, requirePermission('employees:edit'), validateEmployeeId, validateAllowanceBody, employeeController.addAllowance);
router.put('/:id/allowances/:allowanceId', authenticateToken, requirePermission('employees:edit'), validateEmployeeId, validateAllowanceId, validateAllowanceUpdate, employeeController.updateAllowance);
router.delete('/:id/allowances/:allowanceId', authenticateToken, requirePermission('employees:edit'), validateEmployeeId, validateAllowanceId, employeeController.deleteAllowance);

// ── Bulk operations ──────────────────────────────────────────────────────────

router.post(
  '/bulk/deactivate',
  authenticateToken,
  requireAdmin,
  body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
  validateRequest,
  employeeController.bulkDeactivate,
);

export default router;
