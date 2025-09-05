import { Router } from 'express';
import { SettingsController } from '../controllers/settingsController';
import { authenticateToken, requireHR } from '../middleware/auth';
import { body, param, query } from 'express-validator';
import { validateRequest } from '../middleware/validation';

const router = Router();
const settingsController = new SettingsController();

/**
 * @swagger
 * tags:
 *   name: Settings
 *   description: Settings management endpoints for departments and attendance rules
 */

// Validation middleware
const validateCreateDepartment = [
  body('name').notEmpty().trim().isLength({ min: 1, max: 100 }).withMessage('Department name is required and must be less than 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('managerId').optional().isLength({ min: 1 }).withMessage('Valid manager ID is required'),
  validateRequest
];

const validateUpdateDepartment = [
  body('name').optional().trim().isLength({ min: 1, max: 100 }).withMessage('Department name must be less than 100 characters'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description must be less than 500 characters'),
  body('managerId').optional().isLength({ min: 1 }).withMessage('Valid manager ID is required'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  validateRequest
];

const validateDepartmentId = [
  param('id').isLength({ min: 1 }).withMessage('Valid department ID is required'),
  validateRequest
];

const validateAttendanceRules = [
  body('standardCheckInTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Standard check-in time must be in HH:MM format'),
  body('standardCheckOutTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Standard check-out time must be in HH:MM format'),
  body('lateThreshold').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Late threshold must be in HH:MM format'),
  body('halfDayThreshold').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Half day threshold must be in HH:MM format'),
  body('workingHoursPerDay').optional().isFloat({ min: 1, max: 24 }).withMessage('Working hours per day must be between 1 and 24'),
  body('breakDurationMinutes').optional().isInt({ min: 0, max: 480 }).withMessage('Break duration must be between 0 and 480 minutes'),
  body('gracePeriodMinutes').optional().isInt({ min: 0, max: 120 }).withMessage('Grace period must be between 0 and 120 minutes'),
  body('maxLateArrivalsPerMonth').optional().isInt({ min: 0, max: 31 }).withMessage('Max late arrivals must be between 0 and 31'),
  body('autoMarkAbsentAfterHours').optional().isFloat({ min: 0, max: 24 }).withMessage('Auto mark absent hours must be between 0 and 24'),
  body('weekendWorking').optional().isBoolean().withMessage('Weekend working must be a boolean'),
  body('holidayWorking').optional().isBoolean().withMessage('Holiday working must be a boolean'),
  body('flexibleTimings').optional().isBoolean().withMessage('Flexible timings must be a boolean'),
  body('remoteWorkAllowed').optional().isBoolean().withMessage('Remote work allowed must be a boolean'),
  body('overtimeThreshold').optional().isFloat({ min: 1, max: 24 }).withMessage('Overtime threshold must be between 1 and 24 hours'),
  body('overtimeMultiplier').optional().isFloat({ min: 1, max: 3 }).withMessage('Overtime multiplier must be between 1 and 3'),
  validateRequest
];

/**
 * @swagger
 * /api/settings/departments:
 *   post:
 *     summary: Create a new department
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Engineering
 *               description:
 *                 type: string
 *                 example: Software development and technical operations
 *               managerId:
 *                 type: string
 *                 example: manager-123
 *     responses:
 *       201:
 *         description: Department created successfully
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
 *                   example: Department created successfully
 *                 data:
 *                   $ref: '#/components/schemas/Department'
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
 *       403:
 *         description: Forbidden - HR role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.post('/departments', authenticateToken, requireHR, validateCreateDepartment, settingsController.createDepartment);

/**
 * @swagger
 * /api/settings/departments:
 *   get:
 *     summary: Get all departments
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 10
 *         description: Number of departments per page
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by department name or description
 *       - in: query
 *         name: isActive
 *         schema:
 *           type: boolean
 *         description: Filter by active status
 *     responses:
 *       200:
 *         description: Departments retrieved successfully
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
 *                   example: Departments retrieved successfully
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Department'
 *                 pagination:
 *                   $ref: '#/components/schemas/PaginatedResponse/properties/pagination'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/departments', authenticateToken, settingsController.getDepartments);

/**
 * @swagger
 * /api/settings/departments/managers:
 *   get:
 *     summary: Get all department managers
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Department managers retrieved successfully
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
 *                   example: Department managers retrieved successfully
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
 *                       position:
 *                         type: string
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/departments/managers', authenticateToken, settingsController.getDepartmentManagers);

/**
 * @swagger
 * /api/settings/departments/{id}:
 *   get:
 *     summary: Get department by ID
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Department ID
 *     responses:
 *       200:
 *         description: Department retrieved successfully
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
 *                   example: Department retrieved successfully
 *                 data:
 *                   $ref: '#/components/schemas/Department'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Department not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/departments/:id', authenticateToken, validateDepartmentId, settingsController.getDepartmentById);

/**
 * @swagger
 * /api/settings/departments/{id}:
 *   put:
 *     summary: Update department
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Department ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: Engineering
 *               description:
 *                 type: string
 *                 example: Software development and technical operations
 *               managerId:
 *                 type: string
 *                 example: manager-123
 *               isActive:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       200:
 *         description: Department updated successfully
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
 *                   example: Department updated successfully
 *                 data:
 *                   $ref: '#/components/schemas/Department'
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
 *         description: Department not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/departments/:id', authenticateToken, requireHR, validateDepartmentId, validateUpdateDepartment, settingsController.updateDepartment);

/**
 * @swagger
 * /api/settings/departments/{id}:
 *   delete:
 *     summary: Delete department
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Department ID
 *     responses:
 *       200:
 *         description: Department deleted successfully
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
 *                   example: Department deleted successfully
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
 *         description: Department not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.delete('/departments/:id', authenticateToken, requireHR, validateDepartmentId, settingsController.deleteDepartment);

/**
 * @swagger
 * /api/settings/attendance-rules:
 *   get:
 *     summary: Get attendance rules
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Attendance rules retrieved successfully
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
 *                   example: Attendance rules retrieved successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     id:
 *                       type: string
 *                     companyId:
 *                       type: string
 *                     standardCheckInTime:
 *                       type: string
 *                       example: "09:00"
 *                     standardCheckOutTime:
 *                       type: string
 *                       example: "17:00"
 *                     lateThreshold:
 *                       type: string
 *                       example: "09:30"
 *                     halfDayThreshold:
 *                       type: string
 *                       example: "12:00"
 *                     workingHoursPerDay:
 *                       type: number
 *                       example: 8
 *                     breakDurationMinutes:
 *                       type: number
 *                       example: 60
 *                     gracePeriodMinutes:
 *                       type: number
 *                       example: 15
 *                     maxLateArrivalsPerMonth:
 *                       type: number
 *                       example: 3
 *                     autoMarkAbsentAfterHours:
 *                       type: number
 *                       example: 2
 *                     weekendWorking:
 *                       type: boolean
 *                       example: false
 *                     holidayWorking:
 *                       type: boolean
 *                       example: false
 *                     flexibleTimings:
 *                       type: boolean
 *                       example: false
 *                     remoteWorkAllowed:
 *                       type: boolean
 *                       example: false
 *                     overtimeThreshold:
 *                       type: number
 *                       example: 8
 *                     overtimeMultiplier:
 *                       type: number
 *                       example: 1.5
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/attendance-rules', authenticateToken, settingsController.getAttendanceRules);

/**
 * @swagger
 * /api/settings/attendance-rules:
 *   put:
 *     summary: Update attendance rules
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               standardCheckInTime:
 *                 type: string
 *                 example: "09:00"
 *               standardCheckOutTime:
 *                 type: string
 *                 example: "17:00"
 *               lateThreshold:
 *                 type: string
 *                 example: "09:30"
 *               halfDayThreshold:
 *                 type: string
 *                 example: "12:00"
 *               workingHoursPerDay:
 *                 type: number
 *                 example: 8
 *               breakDurationMinutes:
 *                 type: number
 *                 example: 60
 *               gracePeriodMinutes:
 *                 type: number
 *                 example: 15
 *               maxLateArrivalsPerMonth:
 *                 type: number
 *                 example: 3
 *               autoMarkAbsentAfterHours:
 *                 type: number
 *                 example: 2
 *               weekendWorking:
 *                 type: boolean
 *                 example: false
 *               holidayWorking:
 *                 type: boolean
 *                 example: false
 *               flexibleTimings:
 *                 type: boolean
 *                 example: false
 *               remoteWorkAllowed:
 *                 type: boolean
 *                 example: false
 *               overtimeThreshold:
 *                 type: number
 *                 example: 8
 *               overtimeMultiplier:
 *                 type: number
 *                 example: 1.5
 *     responses:
 *       200:
 *         description: Attendance rules updated successfully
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
 *                   example: Attendance rules updated successfully
 *                 data:
 *                   type: object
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
 *       403:
 *         description: Forbidden - HR role required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.put('/attendance-rules', authenticateToken, requireHR, validateAttendanceRules, settingsController.updateAttendanceRules);

/**
 * @swagger
 * /api/settings/attendance-rules/reset:
 *   post:
 *     summary: Reset attendance rules to default
 *     tags: [Settings]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Attendance rules reset successfully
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
 *                   example: Attendance rules reset to default successfully
 *                 data:
 *                   type: object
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
 */
router.post('/attendance-rules/reset', authenticateToken, requireHR, settingsController.resetAttendanceRules);

export default router;
