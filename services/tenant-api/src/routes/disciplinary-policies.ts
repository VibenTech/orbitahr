import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param } from 'express-validator';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';

// Disciplinary policy documents (Disciplinary → Policies). Workspace-scoped,
// gated by the existing `disciplinary` RBAC module — no separate module.
const router = Router();
router.use(authenticateToken);

const wsId = (req: Request): string => req.user!.workspaceId!;

function shape(p: any) {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    version: p.version,
    summary: p.summary,
    steps: Array.isArray(p.steps) ? p.steps : [],
    lastUpdated: p.updatedAt?.toISOString?.() ?? p.updatedAt,
    createdAt: p.createdAt?.toISOString?.() ?? p.createdAt,
  };
}

function normalizeSteps(input: unknown): string[] | undefined {
  if (input === undefined) return undefined;
  if (!Array.isArray(input)) return [];
  return input.filter((s) => typeof s === 'string' && s.trim()).map((s) => (s as string).trim());
}

// GET /api/disciplinary-policies
router.get('/', requirePermission('disciplinary:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const rows = await (db as any).disciplinaryPolicy.findMany({
      where: { workspaceId: wsId(req), deletedAt: null },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    res.json(successResponse(rows.map(shape), 'Disciplinary policies'));
  } catch (err) {
    logApiError(req, 'disciplinaryPolicies.GET_list', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// POST /api/disciplinary-policies
router.post(
  '/',
  requirePermission('disciplinary:create'),
  body('name').trim().isLength({ min: 1, max: 160 }).withMessage('name is required'),
  body('steps').optional().isArray(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const { name, category, version, summary, steps } = req.body;
      const row = await (db as any).disciplinaryPolicy.create({
        data: {
          workspaceId: wsId(req),
          name: String(name).trim(),
          category: category ?? null,
          version: version ?? null,
          summary: summary ?? null,
          steps: normalizeSteps(steps) ?? [],
        },
      });
      res.status(201).json(successResponse(shape(row), 'Policy created'));
    } catch (err) {
      logApiError(req, 'disciplinaryPolicies.POST', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// POST /api/disciplinary-policies/bulk — declared before /:id
router.post(
  '/bulk',
  requirePermission('disciplinary:delete'),
  body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
  body('action').isString(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const { ids } = req.body as { ids: string[] };
      const result = await (db as any).disciplinaryPolicy.updateMany({
        where: { id: { in: ids.filter((i) => typeof i === 'string') }, workspaceId: wsId(req), deletedAt: null },
        data: { deletedAt: new Date() },
      });
      res.json(successResponse({ count: result.count }, 'Bulk delete complete'));
    } catch (err) {
      logApiError(req, 'disciplinaryPolicies.bulk', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

router.get('/:id', requirePermission('disciplinary:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    const row = await (getDb(req) as any).disciplinaryPolicy.findFirst({ where: { id: String(req.params['id']), workspaceId: wsId(req), deletedAt: null } });
    if (!row) {
      res.status(404).json(errorResponse('Policy not found'));
      return;
    }
    res.json(successResponse(shape(row), 'Policy'));
  } catch (err) {
    logApiError(req, 'disciplinaryPolicies.GET_one', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

const updateHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const id = String(req.params['id']);
    const existing = await (db as any).disciplinaryPolicy.findFirst({ where: { id, workspaceId: wsId(req), deletedAt: null }, select: { id: true } });
    if (!existing) {
      res.status(404).json(errorResponse('Policy not found'));
      return;
    }
    const { name, category, version, summary, steps } = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (name !== undefined) {
      data.name = String(name ?? '').trim();
      if (!data.name) {
        res.status(400).json(errorResponse('Name is required'));
        return;
      }
    }
    if (category !== undefined) data.category = category;
    if (version !== undefined) data.version = version;
    if (summary !== undefined) data.summary = summary;
    const normalized = normalizeSteps(steps);
    if (normalized !== undefined) data.steps = normalized;
    const row = await (db as any).disciplinaryPolicy.update({ where: { id }, data });
    res.json(successResponse(shape(row), 'Policy updated'));
  } catch (err) {
    logApiError(req, 'disciplinaryPolicies.UPDATE', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
};
router.patch('/:id', requirePermission('disciplinary:edit'), param('id').notEmpty(), validateRequest, updateHandler);
router.put('/:id', requirePermission('disciplinary:edit'), param('id').notEmpty(), validateRequest, updateHandler);

// DELETE /api/disciplinary-policies/:id
router.delete(
  '/:id',
  requirePermission('disciplinary:delete'),
  param('id').notEmpty(),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const id = String(req.params['id']);
      const existing = await (db as any).disciplinaryPolicy.findFirst({ where: { id, workspaceId: wsId(req), deletedAt: null }, select: { id: true } });
      if (!existing) {
        res.status(404).json(errorResponse('Policy not found'));
        return;
      }
      await (db as any).disciplinaryPolicy.update({ where: { id }, data: { deletedAt: new Date() } });
      res.json(successResponse(null, 'Policy deleted'));
    } catch (err) {
      logApiError(req, 'disciplinaryPolicies.DELETE', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

export default router;
