import { Router } from 'express';
import type { Request, Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { authenticateToken, requireHR } from '../middleware/auth';
import { body, param } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';

const router = Router();

function getDb(req: Request): PrismaClient {
  return req.db as PrismaClient;
}

function userRole(req: Request): string {
  return (req.user as any)?.role ?? 'EMPLOYEE';
}

const validateAnnouncement = [
  body('title').notEmpty().trim().withMessage('Title is required'),
  body('content').notEmpty().withMessage('Content is required'),
  body('isPinned').optional().isBoolean(),
  body('targetRole').optional().isIn(['ADMIN', 'HR', 'MANAGER', 'EMPLOYEE', null, '']),
  body('expiresAt').optional().isISO8601(),
  validateRequest,
];

// GET /api/announcements — all users see announcements relevant to their role
router.get('/', authenticateToken, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req) as any;
    const role = userRole(req);
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(50, parseInt(req.query.limit as string) || 20);
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      AND: [
        { OR: [{ targetRole: null }, { targetRole: '' }, { targetRole: role }] },
        { OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }] },
      ],
    };

    const [items, total] = await Promise.all([
      db.announcement.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        include: { createdBy: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } } },
      }),
      db.announcement.count({ where }),
    ]);

    res.json({ success: true, data: items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to fetch announcements') });
  }
});

// POST /api/announcements — HR/Admin only
router.post('/', authenticateToken, requireHR as any, validateAnnouncement, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req) as any;
    const { title, content, isPinned = false, targetRole, expiresAt } = req.body;
    const item = await db.announcement.create({
      data: {
        title,
        content,
        isPinned: !!isPinned,
        targetRole: targetRole || null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
        createdById: req.user!.userId,
      },
      include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
    });
    res.status(201).json({ success: true, data: item });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to create announcement') });
  }
});

// PUT /api/announcements/:id — HR/Admin only
router.put('/:id', authenticateToken, requireHR as any, [param('id').isUUID(), ...validateAnnouncement], async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req) as any;
    const { title, content, isPinned, targetRole, expiresAt } = req.body;
    const item = await db.announcement.update({
      where: { id: req.params.id },
      data: {
        title, content, isPinned: !!isPinned,
        targetRole: targetRole || null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      },
      include: { createdBy: { select: { id: true, firstName: true, lastName: true } } },
    });
    res.json({ success: true, data: item });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to update announcement') });
  }
});

// DELETE /api/announcements/:id — HR/Admin only
router.delete('/:id', authenticateToken, requireHR as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req) as any;
    await db.announcement.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Announcement deleted' });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to delete announcement') });
  }
});

export default router;
