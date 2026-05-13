import { Router } from 'express';
import { authenticateToken, requireAdmin, requireHR, requireManagerOrAdmin } from '../middleware/auth';
import * as assetController from '../controllers/assetController';

const router = Router();

// Public — no auth required, tenant DB still available via middleware
router.get('/public/tag/:assetTag', assetController.getAssetPublic);

router.use(authenticateToken as any);

// All authenticated users can list and view (controller enforces employee filtering)
router.get('/', assetController.listAssets);
router.get('/stats', requireManagerOrAdmin as any, assetController.getStats);
router.get('/categories', assetController.getCategories);
router.get('/:id', assetController.getAsset);

// Create/update/delete — admin + HR only
router.post('/', requireHR as any, assetController.createAsset);
router.put('/:id', requireHR as any, assetController.updateAsset);
router.delete('/:id', requireAdmin as any, assetController.deleteAsset);

// Assign/unassign — admin, HR, manager
router.post('/:id/assign', requireManagerOrAdmin as any, assetController.assignAsset);
router.post('/:id/unassign', requireManagerOrAdmin as any, assetController.unassignAsset);

export default router;
