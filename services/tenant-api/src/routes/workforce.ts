import { Router } from 'express';
import workforceController from '../controllers/workforceController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = workforceController;
const companyWide = controller.companyWide.bind(controller);

router.use(authenticateToken);

// Literal sub-routes MUST be registered before '/:id' — Express matches
// routes in registration order, so 'overview' etc. would otherwise be
// swallowed by the ':id' param route.
router.get('/overview', requirePermission('workforce:view'), controller.overview.bind(controller));
router.get('/headcount', requirePermission('workforce:view'), controller.headcount.bind(controller));
router.get('/capacity', requirePermission('workforce:view'), controller.capacity.bind(controller));
router.get('/forecast', requirePermission('workforce:view'), controller.forecast.bind(controller));
router.get('/budget', requirePermission('workforce:view'), controller.budget.bind(controller));
router.post('/bulk', requirePermission('workforce:delete'), companyWide, controller.bulk.bind(controller));

// Scenario CRUD
router.get('/', requirePermission('workforce:view'), companyWide, controller.list.bind(controller));
router.get('/:id', requirePermission('workforce:view'), companyWide, controller.getById.bind(controller));
router.post('/', requirePermission('workforce:create'), companyWide, controller.create.bind(controller));
router.post('/:id/duplicate', requirePermission('workforce:create'), companyWide, controller.duplicate.bind(controller));
router.patch('/:id', requirePermission('workforce:edit'), companyWide, controller.update.bind(controller));
router.put('/:id', requirePermission('workforce:edit'), companyWide, controller.update.bind(controller));
router.delete('/:id', requirePermission('workforce:delete'), companyWide, controller.remove.bind(controller));

export default router;
