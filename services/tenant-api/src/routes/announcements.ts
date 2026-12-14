import { Router } from 'express';
import type { Request, Response } from 'express';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { body, param } from 'express-validator';
import { validateRequest } from '../middleware/validation';
import { publicServerErrorMessage } from '../utils/publicError';
import { getDb } from '../utils/getDb';
import { announcementReader } from '../utils/announcementReader';
import { membersOfAudience } from '../utils/audience';
import { announcementService, type AnnouncementActor } from '../services/announcementService';
import { NotificationService } from '../services/notificationService';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const notificationService = new NotificationService();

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

/** Tell the post's audience (except its author) that it is live. Fire-and-forget. */
function notifyAudience(item: { title: string; audience: string }, actor: AnnouncementActor, db: ReturnType<typeof getDb>): void {
  db.user
    .findMany({ where: { id: { not: actor.userId }, ...membersOfAudience(item.audience, actor.workspaceId) }, select: { id: true } })
    .then((users) => notificationService.announcementPublished(users.map((u) => u.id), item.title, db))
    .catch(() => {});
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
router.post('/', authenticateToken, requirePermission('announcements:create') as any, validateAnnouncement, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const actor = actorFromReq(req);
    const item = await announcementService.create(req.body, actor, db);

    if (item.status === 'published') notifyAudience(item, actor, db);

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
router.patch('/:id', authenticateToken, requirePermission('announcements:edit') as any, [param('id').notEmpty(), validateRequest], async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const before = await db.announcement.findFirst({
      where: { id: String(req.params.id), workspaceId: req.user!.workspaceId! },
      select: { status: true, publishDate: true },
    });
    const item = await announcementService.update(String(req.params.id), req.body, req.user!.workspaceId!, db);
    if (!item) { res.status(404).json({ success: false, message: 'Announcement not found' }); return; }
    const wasLive = before?.status === 'PUBLISHED' || (before?.status === 'SCHEDULED' && before.publishDate <= new Date());
    if (item.status === 'published' && !wasLive) notifyAudience(item, actorFromReq(req), db);
    res.json({ success: true, data: item });
  } catch (e) {
    res.status(500).json({ success: false, message: publicServerErrorMessage(e, 'Failed to update announcement') });
  }
});

// PUT /api/announcements/:id — full update (alias of PATCH for compatibility)
router.put('/:id', authenticateToken, requirePermission('announcements:edit') as any, [param('id').notEmpty(), ...validateAnnouncement], async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const before = await db.announcement.findFirst({
      where: { id: String(req.params.id), workspaceId: req.user!.workspaceId! },
      select: { status: true, publishDate: true },
    });
    const item = await announcementService.update(String(req.params.id), req.body, req.user!.workspaceId!, db);
    if (!item) { res.status(404).json({ success: false, message: 'Announcement not found' }); return; }
    const wasLive = before?.status === 'PUBLISHED' || (before?.status === 'SCHEDULED' && before.publishDate <= new Date());
    if (item.status === 'published' && !wasLive) notifyAudience(item, actorFromReq(req), db);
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
