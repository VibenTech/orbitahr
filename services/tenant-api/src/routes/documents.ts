import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { DocumentsController } from '../controllers/hrModulesController';
import { authenticateToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { successResponse, errorResponse } from '../utils/response';

const router = Router();
const ctrl = new DocumentsController();

router.use(authenticateToken);

router.get('/policies', async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const docs = await (db as any).employeeDocument.findMany({
      where: { category: 'POLICY' },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        category: true,
        fileUrl: true,
        objectKey: true,
        mimeType: true,
        sizeBytes: true,
        createdAt: true,
        uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
    res.json(successResponse(docs, 'Policy documents retrieved'));
  } catch {
    res.status(500).json(errorResponse('Internal server error'));
  }
});

router.get('/', ctrl.list.bind(ctrl));

router.post(
  '/',
  body('userId').notEmpty(),
  body('category').notEmpty().trim(),
  body('title').notEmpty().trim(),
  body('fileUrl').notEmpty().trim(),
  validateRequest,
  ctrl.create.bind(ctrl),
);

router.delete('/:id', param('id').notEmpty(), validateRequest, ctrl.remove.bind(ctrl));

export default router;
