import { Router } from 'express';
import { InterviewController } from '../controllers/interviewController';
import { authenticateToken, requirePermission } from '../middleware/auth';

const router = Router();
const controller = new InterviewController();

router.use(authenticateToken);

// Sub-resources: Panels
router.get('/panels', requirePermission('interviews:view'), controller.listPanels);
router.get('/panels/:id', requirePermission('interviews:view'), controller.getPanel);
router.post('/panels', requirePermission('interviews:create'), controller.createPanel);
router.patch('/panels/:id', requirePermission('interviews:edit'), controller.updatePanel);
router.put('/panels/:id', requirePermission('interviews:edit'), controller.updatePanel);
router.delete('/panels/:id', requirePermission('interviews:delete'), controller.removePanel);

// Sub-resources: Templates
router.get('/templates', requirePermission('interviews:view'), controller.listTemplates);
router.get('/templates/:id', requirePermission('interviews:view'), controller.getTemplate);
router.post('/templates', requirePermission('interviews:create'), controller.createTemplate);
router.patch('/templates/:id', requirePermission('interviews:edit'), controller.updateTemplate);
router.put('/templates/:id', requirePermission('interviews:edit'), controller.updateTemplate);
router.delete('/templates/:id', requirePermission('interviews:delete'), controller.removeTemplate);

// Base resource: Interviews
router.get('/', requirePermission('interviews:view'), controller.list);
router.get('/:id', requirePermission('interviews:view'), controller.getById);

router.post('/', requirePermission('interviews:create'), controller.create);
router.post('/bulk', requirePermission('interviews:delete'), controller.bulk);
router.patch('/:id', requirePermission('interviews:edit'), controller.update);
router.put('/:id', requirePermission('interviews:edit'), controller.update);
router.delete('/:id', requirePermission('interviews:delete'), controller.remove);

export default router;
