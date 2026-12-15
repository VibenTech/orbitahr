import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import { authenticateToken, requireAnyPermission, requirePermission } from '../middleware/auth';
import { hasPermission } from '../utils/hasPermission';
import { body, param } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';
import { getDb } from '../utils/getDb';
import { calendarDay, getWorkspaceTimezone } from '../utils/workspaceTime';
import { announcementReader } from '../utils/announcementReader';
import { announcementService, type AnnouncementActor } from '../services/announcementService';
import { notifyAudience } from '../services/announcementNotifier';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const router = Router();

/* Field-level read policy — maps the Role Builder's catalog field ids (rbac.ts)
   to the wire keys announcementService serializes. */
const ANNOUNCEMENTS_READ_MAP: Record<string, readonly string[]> = {
  title: ['title'],
  category: ['category'],
  audience: ['audience'],
  body: ['body'],
  views: ['views'],
  reactions: ['reactions'],
  status: ['status'],
};
// Structural keys the UI needs regardless of field restrictions.
const ANNOUNCEMENTS_READ_ALWAYS_KEEP = [
  'id', 'pinToTop', 'author', 'authorId', 'publishDate', 'createdAt', 'updatedAt',
] as const;

function actorFromReq(req: Request): AnnouncementActor {
  return {
    userId: req.user!.userId,
    departmentId: (req.user as any)?.departmentId ?? null,
    workspaceId: req.user!.workspaceId!,
  };
}

/** Fire-and-forget: the post is saved whether or not the alert goes out. */
function announceLive(item: { title: string; audience: string }, actor: AnnouncementActor, db: ReturnType<typeof getDb>): void {
  notifyAudience({ ...item, workspaceId: actor.workspaceId }, actor.userId, db).catch(() => {});
}

const validateAnnouncement = [
  body('title').notEmpty().trim().withMessage('Title is required'),
  body('body').optional(),
  body('content').optional(),
  body('category').optional().isString(),
  body('audience').optional().isString(),
  body('pinToTop').optional().isBoolean(),
  body('status').optional().isString(),
  body('publishDate').optional({ values: 'falsy' }).isISO8601().withMessage('Publish date must be a valid date'),
  // Without a date a scheduled post would be due at once and go live.
  body('publishDate').custom((date, { req }) => String(req.body?.status ?? '').toLowerCase() !== 'scheduled' || !!date)
    .withMessage('Choose a publish date to schedule this announcement'),
  validateRequest,
];

// A day already gone would go live at once instead of waiting.
const refusePastSchedule = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const { status, publishDate } = req.body ?? {};
    const existing = req.params.id
      ? await db.announcement.findFirst({ where: { id: String(req.params.id), workspaceId }, select: { status: true, publishDate: true } })
      : null;
    const schedules = String(status ?? existing?.status ?? '').toUpperCase() === 'SCHEDULED';
    if (schedules && (status !== undefined || publishDate !== undefined)) {
      const when = new Date(publishDate ?? existing?.publishDate ?? NaN);
      if (when < calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db))) {
        res.status(400).json({ success: false, message: 'The publish date cannot be in the past' });
        return;
      }
    }
    next();
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to save announcement') });
  }
};

/**
 * `announcements:edit` changes any post. Someone who may only write posts can still finish, reschedule or
 * publish their own until it goes live.
 */
const mayChange = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    if (req.user!.isSuperAdmin || hasPermission(req.user!, 'announcements:edit')) { next(); return; }
    const post = await getDb(req).announcement.findFirst({
      where: { id: String(req.params.id), workspaceId: req.user!.workspaceId!, deletedAt: null },
      select: { authorId: true, status: true, publishDate: true },
    });
    const waiting = post?.status === 'DRAFT' || (post?.status === 'SCHEDULED' && post.publishDate > new Date());
    if (post?.authorId === req.user!.userId && waiting) { next(); return; }
    res.status(403).json({ success: false, message: 'You can only change your own announcements, until they go live' });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to update announcement') });
  }
};

// GET /api/announcements/analytics — engagement analytics (must precede /:id)
router.get(
  '/analytics',
  authenticateToken,
  requirePermission('announcements:view') as any,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const data = await announcementService.analytics(req.user!.workspaceId!, db);
      res.json({ success: true, data });
    } catch (e) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to load announcement analytics') });
    }
  },
);

// GET /api/announcements — list (feed / scheduled / drafts / archived)
router.get('/', authenticateToken, requirePermission('announcements:view') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const { status, category, search } = req.query as Record<string, string | undefined>;
    const data = await announcementService.list({ status, category, search }, await announcementReader(req), req.user!.workspaceId!, db);
    const rule = expandFieldRule(getFieldRule(req, 'announcements', 'view'), ANNOUNCEMENTS_READ_MAP);
    res.json({ success: true, data: filterFields(data, rule, ANNOUNCEMENTS_READ_ALWAYS_KEEP) });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to fetch announcements') });
  }
});

// GET /api/announcements/:id
router.get('/:id', authenticateToken, requirePermission('announcements:view') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const item = await announcementService.getById(String(req.params.id), await announcementReader(req), req.user!.workspaceId!, db);
    if (!item) { res.status(404).json({ success: false, message: 'Announcement not found' }); return; }
    const rule = expandFieldRule(getFieldRule(req, 'announcements', 'view'), ANNOUNCEMENTS_READ_MAP);
    res.json({ success: true, data: filterFields(item, rule, ANNOUNCEMENTS_READ_ALWAYS_KEEP) });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to fetch announcement') });
  }
});

// POST /api/announcements
router.post('/', authenticateToken, requirePermission('announcements:create') as any, validateAnnouncement, refusePastSchedule, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const actor = actorFromReq(req);
    const item = await announcementService.create(req.body, actor, db);

    if (item.status === 'published') announceLive(item, actor, db);

    res.status(201).json({ success: true, data: item });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to create announcement') });
  }
});

// POST /api/announcements/bulk — { ids, action }
router.post('/bulk', authenticateToken, requirePermission('announcements:delete') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const { ids, action } = req.body as { ids: string[]; action: string };
    const count = await announcementService.bulk(ids, action, req.user!.workspaceId!, db);
    res.json({ success: true, data: { count } });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to perform bulk action') });
  }
});

// POST /api/announcements/:id/duplicate
router.post('/:id/duplicate', authenticateToken, requirePermission('announcements:create') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const item = await announcementService.duplicate(String(req.params.id), actorFromReq(req), db);
    if (!item) { res.status(404).json({ success: false, message: 'Announcement not found' }); return; }
    res.status(201).json({ success: true, data: item });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to duplicate announcement') });
  }
});

// POST /api/announcements/:id/view — record a unique view (any authenticated user)
router.post('/:id/view', authenticateToken, requirePermission('announcements:view') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const views = await announcementService.recordView(String(req.params.id), actorFromReq(req), await announcementReader(req), db);
    if (views === null) { res.status(404).json({ success: false, message: 'Announcement not found' }); return; }
    res.json({ success: true, data: { views } });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to record view') });
  }
});

// POST /api/announcements/:id/react — toggle a reaction (any authenticated user)
router.post('/:id/react', authenticateToken, requirePermission('announcements:view') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const emoji = String(req.body?.emoji ?? '❤️');
    const result = await announcementService.react(String(req.params.id), emoji, actorFromReq(req), await announcementReader(req), db);
    if (result === null) { res.status(404).json({ success: false, message: 'Announcement not found' }); return; }
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to react to announcement') });
  }
});

// PATCH /api/announcements/:id — update / status change / archive / restore
router.patch('/:id', authenticateToken, requireAnyPermission(['announcements:edit', 'announcements:create']) as any, [param('id').notEmpty(), validateRequest], mayChange, refusePastSchedule, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const before = await db.announcement.findFirst({
      where: { id: String(req.params.id), workspaceId: req.user!.workspaceId! },
      select: { status: true, publishDate: true },
    });
    const item = await announcementService.update(String(req.params.id), req.body, req.user!.workspaceId!, db);
    if (!item) { res.status(404).json({ success: false, message: 'Announcement not found' }); return; }
    const wasLive = before?.status === 'PUBLISHED' || (before?.status === 'SCHEDULED' && before.publishDate <= new Date());
    if (item.status === 'published' && !wasLive) announceLive(item, actorFromReq(req), db);
    res.json({ success: true, data: item });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to update announcement') });
  }
});

// PUT /api/announcements/:id — full update (alias of PATCH for compatibility)
router.put('/:id', authenticateToken, requireAnyPermission(['announcements:edit', 'announcements:create']) as any, [param('id').notEmpty(), ...validateAnnouncement], mayChange, refusePastSchedule, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const before = await db.announcement.findFirst({
      where: { id: String(req.params.id), workspaceId: req.user!.workspaceId! },
      select: { status: true, publishDate: true },
    });
    const item = await announcementService.update(String(req.params.id), req.body, req.user!.workspaceId!, db);
    if (!item) { res.status(404).json({ success: false, message: 'Announcement not found' }); return; }
    const wasLive = before?.status === 'PUBLISHED' || (before?.status === 'SCHEDULED' && before.publishDate <= new Date());
    if (item.status === 'published' && !wasLive) announceLive(item, actorFromReq(req), db);
    res.json({ success: true, data: item });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to update announcement') });
  }
});

// DELETE /api/announcements/:id — soft delete
router.delete('/:id', authenticateToken, requirePermission('announcements:delete') as any, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const ok = await announcementService.remove(String(req.params.id), req.user!.workspaceId!, db);
    if (!ok) { res.status(404).json({ success: false, message: 'Announcement not found' }); return; }
    res.json({ success: true, message: 'Announcement deleted' });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to delete announcement') });
  }
});

export default router;
