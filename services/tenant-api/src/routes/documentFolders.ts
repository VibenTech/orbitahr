import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { documentViewer, visibleDocuments } from '../utils/documentAccess';

const router = Router();
router.use(authenticateToken);

function transformFolder(row: any) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    count: row._count?.documents ?? 0,
    createdAt: row.createdAt?.toISOString?.() ?? row.createdAt,
    updatedAt: row.updatedAt?.toISOString?.() ?? row.updatedAt,
  };
}

// ── GET /api/document-folders — with live document counts ───────────────────
router.get('/', requirePermission('document:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const folders = await (db as any).documentFolder.findMany({ where: { workspaceId, deletedAt: null }, orderBy: { name: 'asc' } });

    // Document.folder is a denormalized string label, not a real FK — count by name,
    // and only what the caller can open, so the number matches the list beside it.
    const counts = await (db as any).document.groupBy({ by: ['folder'], where: { workspaceId, deletedAt: null, ...visibleDocuments(await documentViewer(req, 'view')) }, _count: { id: true } });
    const countMap = new Map<string, number>(counts.map((c: any) => [c.folder, c._count.id]));

    const data = folders.map((f: any) => ({
      id: f.id,
      name: f.name,
      description: f.description,
      count: countMap.get(f.name) ?? 0,
      createdAt: f.createdAt?.toISOString?.() ?? f.createdAt,
      updatedAt: f.updatedAt?.toISOString?.() ?? f.updatedAt,
    }));
    res.json(successResponse(data, 'Document folders'));
  } catch (err) {
    logApiError(req, 'documentFolders.GET_list', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── POST /api/document-folders ───────────────────────────────────────────────
// Folders are shared by the whole workspace, so making one is an edit right,
// not the self-service `document:create` every employee holds.
router.post(
  '/',
  requirePermission('document:edit'),
  body('name').trim().notEmpty().withMessage('name is required'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const { name, description } = req.body;

      if (String(name).toLowerCase() === 'archived') { res.status(400).json(errorResponse('"Archived" is reserved for archived documents')); return; }

      const dupe = await (db as any).documentFolder.findFirst({ where: { workspaceId, name, deletedAt: null } });
      if (dupe) { res.status(409).json(errorResponse('A folder with this name already exists')); return; }

      const row = await (db as any).documentFolder.create({ data: { workspaceId, name, description: description ?? null } });
      res.status(201).json(successResponse(transformFolder(row), 'Folder created'));
    } catch (err) {
      logApiError(req, 'documentFolders.POST', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── PATCH /api/document-folders/:id ──────────────────────────────────────────
router.patch(
  '/:id',
  requirePermission('document:edit'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const id = String(req.params['id']);
      const existing = await (db as any).documentFolder.findFirst({ where: { id, workspaceId, deletedAt: null } });
      if (!existing) { res.status(404).json(errorResponse('Folder not found')); return; }

      const { name, description } = req.body;
      const data: any = {};
      if (name !== undefined) data.name = name;
      if (description !== undefined) data.description = description;

      const row = await (db as any).documentFolder.update({ where: { id }, data });

      // Keep denormalized Document.folder labels in sync with a rename.
      if (name !== undefined && name !== existing.name) {
        await (db as any).document.updateMany({ where: { workspaceId, folder: existing.name }, data: { folder: name } });
      }
      res.json(successResponse(transformFolder(row), 'Folder updated'));
    } catch (err) {
      logApiError(req, 'documentFolders.PATCH', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── DELETE /api/document-folders/:id ─────────────────────────────────────────
router.delete('/:id', requirePermission('document:delete'), param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const id = String(req.params['id']);
    const existing = await (db as any).documentFolder.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) { res.status(404).json(errorResponse('Folder not found')); return; }

    await (db as any).documentFolder.update({ where: { id }, data: { deletedAt: new Date() } });
    // Documents keep their folder label — they fall back to "General" navigation on next move.
    res.json(successResponse(null, 'Folder deleted'));
  } catch (err) {
    logApiError(req, 'documentFolders.DELETE', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

export default router;
