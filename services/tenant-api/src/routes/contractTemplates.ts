import { Router } from 'express';
import type { Request, Response } from 'express';
import { body } from 'express-validator';
import type { PrismaClient } from '@prisma/tenant-client';
import { authenticateToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import * as contractTemplateService from '../services/contractTemplateService';
import { publicHttpErrorMessage, publicServerErrorMessage } from '../utils/publicError';
import { getDb } from '../utils/getDb';

const router = Router();
router.use(authenticateToken);

function uid(req: Request) { return req.user!.userId; }
function role(req: Request): string { return (req.user as any)?.role ?? 'EMPLOYEE'; }

const ADMIN_ROLES = ['ADMIN'];
const ADMIN_HR_ROLES = ['ADMIN', 'HR'];

// GET /api/contracts/templates — list all templates (ADMIN, HR)
router.get('/', async (req: Request, res: Response): Promise<void> => {
  try {
    if (!ADMIN_HR_ROLES.includes(role(req))) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    const templates = await contractTemplateService.listTemplates(getDb(req));
    res.json({ success: true, data: templates });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
  }
});

// GET /api/contracts/templates/:id — get single template (ADMIN, HR)
router.get('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    if (!ADMIN_HR_ROLES.includes(role(req))) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    const template = await contractTemplateService.getTemplate(req.params.id as string, getDb(req));
    res.json({ success: true, data: template });
  } catch (e) {
    const err = e as Error & { status?: number };
    const status = err.status ?? 500;
    res.status(status).json({
      success: false,
      message: publicHttpErrorMessage(e, status, 'Failed'),
    });
  }
});

// POST /api/contracts/templates — create template (ADMIN only)
router.post(
  '/',
  [
    body('name').notEmpty().withMessage('Name is required'),
    body('type').notEmpty().isIn(['OFFER_LETTER', 'EMPLOYMENT_CONTRACT', 'NDA', 'AMENDMENT', 'PROBATION_CONFIRMATION']).withMessage('Invalid type'),
    body('body').notEmpty().withMessage('Body is required'),
    body('isActive').optional().isBoolean(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!ADMIN_ROLES.includes(role(req))) {
        res.status(403).json({ success: false, message: 'Only admins can create contract templates' });
        return;
      }
      const template = await contractTemplateService.createTemplate(
        {
          name: req.body.name,
          type: req.body.type,
          body: req.body.body,
          isActive: req.body.isActive,
        },
        getDb(req),
      );
      res.status(201).json({ success: true, data: template });
    } catch (e) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed') });
    }
  },
);

// PUT /api/contracts/templates/:id — update template (ADMIN only)
router.put(
  '/:id',
  [
    body('name').optional().notEmpty(),
    body('type').optional().isIn(['OFFER_LETTER', 'EMPLOYMENT_CONTRACT', 'NDA', 'AMENDMENT', 'PROBATION_CONFIRMATION']),
    body('body').optional().notEmpty(),
    body('isActive').optional().isBoolean(),
    validateRequest,
  ],
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!ADMIN_ROLES.includes(role(req))) {
        res.status(403).json({ success: false, message: 'Only admins can update contract templates' });
        return;
      }
      const template = await contractTemplateService.updateTemplate(
        req.params.id as string,
        {
          name: req.body.name,
          type: req.body.type,
          body: req.body.body,
          isActive: req.body.isActive,
        },
        getDb(req),
      );
      res.json({ success: true, data: template });
    } catch (e) {
      const err = e as Error & { status?: number };
      const status = err.status ?? 500;
      res.status(status).json({
        success: false,
        message: publicHttpErrorMessage(e, status, 'Failed'),
      });
    }
  },
);

// DELETE /api/contracts/templates/:id — delete template (ADMIN only)
router.delete('/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    if (!ADMIN_ROLES.includes(role(req))) {
      res.status(403).json({ success: false, message: 'Only admins can delete contract templates' });
      return;
    }
    await contractTemplateService.deleteTemplate(req.params.id as string, getDb(req));
    res.json({ success: true, message: 'Template deleted' });
  } catch (e) {
    const err = e as Error & { status?: number };
    const status = err.status ?? 500;
    res.status(status).json({
      success: false,
      message: publicHttpErrorMessage(e, status, 'Failed'),
    });
  }
});

// POST /api/contracts/templates/:templateId/generate/:employeeId — generate contract PDF (ADMIN, HR)
router.post('/:templateId/generate/:employeeId', async (req: Request, res: Response): Promise<void> => {
  try {
    if (!ADMIN_HR_ROLES.includes(role(req))) {
      res.status(403).json({ success: false, message: 'Forbidden' });
      return;
    }
    const tenantSlug = (req as any).tenant?.slug ?? 'unknown';
    const result = await contractTemplateService.generateContract(
      req.params.templateId as string,
      req.params.employeeId as string,
      tenantSlug,
      uid(req),
      getDb(req),
    );
    res.status(201).json(result);
  } catch (e) {
    const err = e as Error & { status?: number };
    const status = err.status ?? 500;
    res.status(status).json({
      success: false,
      message: publicHttpErrorMessage(e, status, 'Failed'),
    });
  }
});

export default router;
