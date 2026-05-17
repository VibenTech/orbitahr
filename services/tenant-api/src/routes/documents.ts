import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { DocumentsController } from '../controllers/hrModulesController';
import { authenticateToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { UserRole } from '../types';
import { logApiError } from '../lib/logger';
import { getDb } from '../utils/getDb';
import { successResponse, errorResponse } from '../utils/response';

const router = Router();
const ctrl = new DocumentsController();

router.use(authenticateToken);

router.get('/policies', async (req: Request, res: Response): Promise<void> => {
  try {
    const prisma = getDb(req);
    const role = req.user!.role;
    const uid = req.user!.userId;

    const select = {
      id: true,
      title: true,
      category: true,
      fileUrl: true,
      objectKey: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
      uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
    };

    const docModel = (prisma as any).employeeDocument;

    let docs;
    if (role === UserRole.ADMIN || role === UserRole.HR) {
      docs = await docModel.findMany({
        where: { category: 'POLICY' },
        orderBy: { createdAt: 'desc' },
        select,
      });
    } else if (role === UserRole.MANAGER) {
      docs = await docModel.findMany({
        where: {
          category: 'POLICY',
          OR: [{ userId: uid }, { user: { managerId: uid } }],
        },
        orderBy: { createdAt: 'desc' },
        select,
      });
    } else {
      docs = await docModel.findMany({
        where: { category: 'POLICY', userId: uid },
        orderBy: { createdAt: 'desc' },
        select,
      });
    }
    res.json(successResponse(docs, 'Policy documents retrieved'));
  } catch (err) {
    logApiError(req, 'documents.GET_policies', err);
    res.status(500).json(errorResponse('Internal server error', undefined, req));
  }
});

router.get('/', ctrl.list.bind(ctrl));

router.post(
  '/',
  body('userId').notEmpty(),
  body('category').notEmpty().trim(),
  body('title').notEmpty().trim(),
  body('fileUrl').notEmpty().trim(),
  body('url').optional().isURL().withMessage('url must be a valid URL'),
  validateRequest,
  ctrl.create.bind(ctrl),
);

router.delete('/:id', param('id').notEmpty(), validateRequest, ctrl.remove.bind(ctrl));

export default router;
