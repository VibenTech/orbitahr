import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';

const router = Router();
router.use(authenticateToken);

function transformSpace(row: any) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    icon: row.icon,
    color: row.color,
    projectCount: row._count?.projects ?? undefined,
    createdAt: row.createdAt?.toISOString?.() ?? row.createdAt,
    updatedAt: row.updatedAt?.toISOString?.() ?? row.updatedAt,
    deletedAt: row.deletedAt?.toISOString?.() ?? null,
  };
}

// GET /api/spaces — flat list
router.get(
  '/',
  requirePermission('projects:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const rows = await (db as any).space.findMany({
        where: { workspaceId: req.user!.workspaceId!, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        include: { _count: { select: { projects: true } } },
      });
      res.json(successResponse(rows.map(transformSpace), 'Spaces'));
    } catch (err) {
      logApiError(req, 'spaces.GET_list', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// GET /api/spaces/:id
router.get(
  '/:id',
  requirePermission('projects:view'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const row = await (db as any).space.findFirst({
        where: { id: String(req.params['id']), workspaceId: req.user!.workspaceId!, deletedAt: null },
        include: { _count: { select: { projects: true } } },
      });
      if (!row) { res.status(404).json(errorResponse('Space not found')); return; }
      res.json(successResponse(transformSpace(row), 'Space'));
    } catch (err) {
      logApiError(req, 'spaces.GET_one', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// POST /api/spaces
router.post(
  '/',
  requirePermission('projects:create'),
  body('name').notEmpty().withMessage('name is required'),
  body('icon').optional().isString(),
  body('color').optional().isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const { name, description, icon = 'code', color = 'blue' } = req.body;
      const row = await (db as any).space.create({
        data: { workspaceId, name, description: description ?? null, icon, color },
        include: { _count: { select: { projects: true } } },
      });
      res.status(201).json(successResponse(transformSpace(row), 'Space created'));
    } catch (err) {
      logApiError(req, 'spaces.POST', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// PATCH/PUT /api/spaces/:id
const updateSpace = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const id = String(req.params['id']);
    // Workspace check lives on the existence guard; the update-by-id below is
    // safe only because this findFirst proves the row is in the caller's workspace.
    const existing = await (db as any).space.findFirst({
      where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null },
    });
    if (!existing) { res.status(404).json(errorResponse('Space not found')); return; }
    const { name, description, icon, color } = req.body;
    if (name !== undefined && !String(name ?? '').trim()) { res.status(400).json(errorResponse('name is required')); return; }
    const data: any = {};
    if (name !== undefined) data.name = name;
    if (description !== undefined) data.description = description;
    if (icon !== undefined) data.icon = icon;
    if (color !== undefined) data.color = color;
    const row = await (db as any).space.update({
      where: { id }, data,
      include: { _count: { select: { projects: true } } },
    });
    res.json(successResponse(transformSpace(row), 'Space updated'));
  } catch (err) {
    logApiError(req, 'spaces.UPDATE', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
};
router.patch('/:id', requirePermission('projects:edit'), param('id').notEmpty(), validateRequest, updateSpace);
router.put('/:id', requirePermission('projects:edit'), param('id').notEmpty(), validateRequest, updateSpace);

// DELETE /api/spaces/:id — soft delete (projects keep, spaceId set null)
router.delete(
  '/:id',
  requirePermission('projects:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).space.findFirst({
        where: { id, workspaceId: req.user!.workspaceId!, deletedAt: null },
      });
      if (!existing) { res.status(404).json(errorResponse('Space not found')); return; }
      await (db as any).space.update({ where: { id }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Space deleted'));
    } catch (err) {
      logApiError(req, 'spaces.DELETE', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

export default router;
