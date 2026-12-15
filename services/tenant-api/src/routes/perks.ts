import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';

// Employee perks (Benefits → Perks). Workspace-scoped, gated by the existing
// `benefits` RBAC module — no separate module.
const router = Router();
router.use(authenticateToken);

const wsId = (req: Request): string => req.user!.workspaceId!;

function shape(p: any) {
  return {
    id: p.id,
    name: p.name,
    value: p.value,
    description: p.description,
    tone: p.tone,
    icon: p.icon,
    isActive: p.isActive,
    createdAt: p.createdAt?.toISOString?.() ?? p.createdAt,
    updatedAt: p.updatedAt?.toISOString?.() ?? p.updatedAt,
  };
}

// GET /api/perks
router.get('/', requirePermission('benefits:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const rows = await (db as any).perk.findMany({
      where: { workspaceId: wsId(req), deletedAt: null },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }, { id: 'asc' }],
    });
    res.json(successResponse(rows.map(shape), 'Perks'));
  } catch (err) {
    logApiError(req, 'perks.GET_list', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// POST /api/perks
router.post(
  '/',
  requirePermission('benefits:create'),
  body('name').trim().isLength({ min: 1, max: 120 }).withMessage('name is required'),
  body('tone').optional().isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const { name, value, description, tone, icon, isActive } = req.body;
      const row = await (db as any).perk.create({
        data: {
          workspaceId: wsId(req),
          name: String(name).trim(),
          value: value ?? null,
          description: description ?? null,
          tone: tone || 'primary',
          icon: icon ?? null,
          isActive: isActive === undefined ? true : Boolean(isActive),
        },
      });
      res.status(201).json(successResponse(shape(row), 'Perk created'));
    } catch (err) {
      logApiError(req, 'perks.POST', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// POST /api/perks/bulk — declared before /:id
router.post(
  '/bulk',
  requirePermission('benefits:delete'),
  body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
  body('action').isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const { ids } = req.body as { ids: string[] };
      const result = await (db as any).perk.updateMany({
        where: { id: { in: ids.filter((i) => typeof i === 'string') }, workspaceId: wsId(req), deletedAt: null },
        data: { deletedAt: new Date() },
      });
      res.json(successResponse({ count: result.count }, 'Bulk delete complete'));
    } catch (err) {
      logApiError(req, 'perks.bulk', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

router.get('/:id', requirePermission('benefits:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    const row = await (getDb(req) as any).perk.findFirst({ where: { id: String(req.params['id']), workspaceId: wsId(req), deletedAt: null } });
    if (!row) {
      res.status(404).json(errorResponse('Perk not found'));
      return;
    }
    res.json(successResponse(shape(row), 'Perk'));
  } catch (err) {
    logApiError(req, 'perks.GET_one', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

const updateHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const id = String(req.params['id']);
    const existing = await (db as any).perk.findFirst({ where: { id, workspaceId: wsId(req), deletedAt: null }, select: { id: true } });
    if (!existing) {
      res.status(404).json(errorResponse('Perk not found'));
      return;
    }
    const { name, value, description, tone, icon, isActive } = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (name !== undefined) {
      data.name = String(name ?? '').trim();
      if (!data.name) {
        res.status(400).json(errorResponse('Name is required'));
        return;
      }
    }
    if (value !== undefined) data.value = value;
    if (description !== undefined) data.description = description;
    if (tone !== undefined) data.tone = tone;
    if (icon !== undefined) data.icon = icon;
    if (isActive !== undefined) data.isActive = Boolean(isActive);
    const row = await (db as any).perk.update({ where: { id }, data });
    res.json(successResponse(shape(row), 'Perk updated'));
  } catch (err) {
    logApiError(req, 'perks.UPDATE', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
};
router.patch('/:id', requirePermission('benefits:edit'), param('id').notEmpty(), validateRequest, updateHandler);
router.put('/:id', requirePermission('benefits:edit'), param('id').notEmpty(), validateRequest, updateHandler);

// DELETE /api/perks/:id
router.delete(
  '/:id',
  requirePermission('benefits:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).perk.findFirst({ where: { id, workspaceId: wsId(req), deletedAt: null }, select: { id: true } });
      if (!existing) {
        res.status(404).json(errorResponse('Perk not found'));
        return;
      }
      await (db as any).perk.update({ where: { id }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Perk deleted'));
    } catch (err) {
      logApiError(req, 'perks.DELETE', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

export default router;
