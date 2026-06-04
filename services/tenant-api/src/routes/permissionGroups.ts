import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requireAdmin } from '../middleware/auth';
import { publicServerErrorMessage } from '../utils/publicError';
import { getDb } from '../utils/getDb';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: PermissionGroups
 *   description: Permission Group management endpoints
 */

/**
 * @swagger
 * /api/permission-groups:
 *   get:
 *     summary: List all permission groups with their permissions
 *     tags: [PermissionGroups]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Permission groups retrieved successfully
 */
router.get('/', authenticateToken, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const groups = await db.permissionGroup.findMany({
      orderBy: { name: 'asc' },
      include: {
        permissions: {
          include: { permission: { select: { id: true, key: true, label: true, group: true } } },
        },
      },
    });

    const data = groups.map((g) => ({
      id: g.id,
      name: g.name,
      description: g.description,
      permissions: g.permissions.map((gp) => gp.permission),
    }));

    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Failed to fetch permission groups') });
  }
});

export default router;
