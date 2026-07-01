

import { Router } from 'express';
import { query } from 'express-validator';
import { authenticateToken, requireAdmin, requireHR, requireManagerOrAdmin, requirePermission } from '../middleware/auth';
import * as assetController from '../controllers/assetController';
import { looseLimiter } from '../middleware/rateLimiting';
import { validateRequest } from '../middleware/validation';

const router = Router();


router.get('/public/tag/:assetTag', looseLimiter as any, assetController.getAssetPublic);

router.use(authenticateToken as any);


router.get(
  '/',
  query('status').optional().isIn(['AVAILABLE', 'IN_USE', 'MAINTENANCE', 'RETIRED']).withMessage('Invalid status value'),
  validateRequest,
  assetController.listAssets,
);


router.get('/stats', requirePermission('assets:view') as any, assetController.getStats);


router.get('/categories', assetController.getCategories);


router.get('/:id', assetController.getAsset);

router.post('/', requirePermission('assets:create') as any, assetController.createAsset);
router.put('/:id', requirePermission('assets:edit') as any, assetController.updateAsset);
router.delete('/:id', requirePermission('assets:delete') as any, assetController.deleteAsset);


router.post('/:id/assign', requirePermission('assets:edit') as any, assetController.assignAsset);


router.post('/:id/unassign', requirePermission('assets:edit') as any, assetController.unassignAsset);


router.get('/:id/history', requirePermission('assets:view') as any, assetController.getAssetHistory);

export default router;
