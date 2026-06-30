/**
 * @swagger
 * tags:
 *   name: Assets
 *   description: Company asset management
 */

import { Router } from 'express';
import { query } from 'express-validator';
import { authenticateToken, requireAdmin, requireHR, requireManagerOrAdmin, requirePermission } from '../middleware/auth';
import * as assetController from '../controllers/assetController';
import { looseLimiter } from '../middleware/rateLimiting';
import { validateRequest } from '../middleware/validation';

const router = Router();

/**
 * @swagger
 * /api/assets/public/tag/{assetTag}:
 *   get:
 *     summary: Look up an asset by its physical tag (public, no auth)
 *     tags: [Assets]
 *     parameters:
 *       - in: path
 *         name: assetTag
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Asset found
 *       404:
 *         description: Asset not found
 */
router.get('/public/tag/:assetTag', looseLimiter as any, assetController.getAssetPublic);

router.use(authenticateToken as any);

/**
 * @swagger
 * /api/assets:
 *   get:
 *     summary: List assets (employees see only their own assigned assets)
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [AVAILABLE, ASSIGNED, MAINTENANCE, RETIRED, LOST]
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Assets listed successfully
 *   post:
 *     summary: Create a new asset (HR/Admin only)
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, category]
 *             properties:
 *               name:
 *                 type: string
 *               category:
 *                 type: string
 *               serialNumber:
 *                 type: string
 *               condition:
 *                 type: string
 *                 enum: [EXCELLENT, GOOD, FAIR, POOR, DAMAGED]
 *     responses:
 *       201:
 *         description: Asset created
 */
router.get(
  '/',
  query('status').optional().isIn(['AVAILABLE', 'IN_USE', 'MAINTENANCE', 'RETIRED']).withMessage('Invalid status value'),
  validateRequest,
  assetController.listAssets,
);

/**
 * @swagger
 * /api/assets/stats:
 *   get:
 *     summary: Get asset counts by status (Manager/Admin only)
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Asset statistics
 */
router.get('/stats', requirePermission('assets:view') as any, assetController.getStats);

/**
 * @swagger
 * /api/assets/categories:
 *   get:
 *     summary: List distinct asset categories
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Categories list
 */
router.get('/categories', assetController.getCategories);

/**
 * @swagger
 * /api/assets/{id}:
 *   get:
 *     summary: Get asset by ID
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Asset found
 *       404:
 *         description: Asset not found
 *   put:
 *     summary: Update asset (HR/Admin only)
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Asset updated
 *   delete:
 *     summary: Delete asset (Admin only)
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Asset deleted
 */
router.get('/:id', assetController.getAsset);

router.post('/', requirePermission('assets:create') as any, assetController.createAsset);
router.put('/:id', requirePermission('assets:edit') as any, assetController.updateAsset);
router.delete('/:id', requirePermission('assets:delete') as any, assetController.deleteAsset);

/**
 * @swagger
 * /api/assets/{id}/assign:
 *   post:
 *     summary: Assign asset to an employee (Manager/Admin/HR)
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [assignedToId]
 *             properties:
 *               assignedToId:
 *                 type: string
 *               notes:
 *                 type: string
 *     responses:
 *       200:
 *         description: Asset assigned
 */
router.post('/:id/assign', requirePermission('assets:edit') as any, assetController.assignAsset);

/**
 * @swagger
 * /api/assets/{id}/unassign:
 *   post:
 *     summary: Unassign asset from its current holder (Manager/Admin/HR)
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Asset unassigned
 */
router.post('/:id/unassign', requirePermission('assets:edit') as any, assetController.unassignAsset);

/**
 * @swagger
 * /api/assets/{id}/history:
 *   get:
 *     summary: Paginated assignment/status history for an asset (Manager/Admin/HR)
 *     tags: [Assets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: History retrieved
 */
router.get('/:id/history', requirePermission('assets:view') as any, assetController.getAssetHistory);

export default router;
