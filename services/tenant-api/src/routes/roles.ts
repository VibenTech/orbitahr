import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { publicServerErrorMessage } from '../utils/publicError';
import { errorResponse } from '../utils/response';
import { getDb } from '../utils/getDb';

const router = Router();

// GET /api/roles — role catalog (used by settings → dashboard panel configurator)
router.get(
  '/',
  authenticateToken,
  requirePermission('settings:view'),
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const roles = await db.role.findMany({
        where: { deletedAt: null },
        orderBy: [{ isSystem: 'desc' }, { createdAt: 'asc' }],
        select: {
          id: true,
          name: true,
          description: true,
          color: true,
          isSystem: true,
          _count: { select: { userAssignments: true } },
        },
      });
      res.json({
        success: true,
        data: roles.map((r) => ({
          id: r.id,
          name: r.name,
          description: r.description,
          color: r.color,
          isSystem: r.isSystem,
          userCount: r._count.userAssignments,
        })),
      });
    } catch (error) {
      res.status(500).json(errorResponse(publicServerErrorMessage(error, 'Failed to load roles')));
    }
  },
);

export default router;
