import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { audiencesOf } from '../utils/audience';

/* ────────────────────────────────────────────────────────────────────
   Announcements — company-wide news feed. Backs the tenant-web
   Announcements module (Feed / Scheduled / Drafts / Analytics tabs).

   The frontend `Announcement` shape uses lowercase status/category and
   flat `views` / `reactions` counts + a display `author` string, so every
   read goes through `serialize()`. Engagement (views / reactions) is
   tracked in AnnouncementView / AnnouncementReaction rows so the
   Analytics tab (views-over-time, reach-by-department, reaction
   breakdown) is computed from real data rather than mocked.
──────────────────────────────────────────────────────────────────── */

const VALID_CATEGORIES = ['news', 'policy', 'event', 'benefit', 'alert'] as const;
const VALID_STATUSES = ['DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED'] as const;
export const REACTION_EMOJIS = ['🚀', '❤️', '🎉', '👍', '🙌', '🧘'] as const;

type StatusEnum = (typeof VALID_STATUSES)[number];

export interface AnnouncementActor {
  userId: string;
  departmentId?: string | null;
  workspaceId: string;
}

/** Who is reading. `canManage` (create, edit or approve announcements) sees drafts and every audience. */
export interface AnnouncementReader {
  employeeId: string | null;
  departmentId: string | null;
  canManage: boolean;
  /** The viewer's login, so each row can say which reactions are theirs. */
  userId?: string;
}

/**
 * What a reader may see: live posts addressed to them. A scheduled post goes
 * live when its date arrives, by being read as published from then on — there
 * is no background job to flip it.
 */
export async function visibleAnnouncements(
  reader: AnnouncementReader,
  workspaceId: string,
  db: PrismaClient,
): Promise<Prisma.AnnouncementWhereInput> {
  if (reader.canManage) return {};
  const audiences = await audiencesOf(reader, workspaceId, db);
  return {
    AND: [
      { OR: [{ status: 'PUBLISHED' }, { status: 'SCHEDULED', publishDate: { lte: new Date() } }] },
      { OR: audiences.map((audience) => ({ audience: { equals: audience, mode: 'insensitive' as const } })) },
    ],
  };
}

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  category: string;
  audience: string;
  pinToTop: boolean;
  status: string; // lowercase for the frontend
  author: string;
  authorId: string | null;
  publishDate: string;
  views: number;
  reactions: number;
  /** Count per emoji, e.g. { "👍": 3, "🎉": 1 }. */
  reactionCounts: Record<string, number>;
  /** The emojis the viewer has reacted with. */
  myReactions: string[];
  createdAt: string;
  updatedAt: string;
}

/** Normalize an incoming status (any casing / label) to the enum, or undefined. */
function toStatusEnum(v: unknown): StatusEnum | undefined {
  if (typeof v !== 'string') return undefined;
  const up = v.trim().toUpperCase();
  return (VALID_STATUSES as readonly string[]).includes(up) ? (up as StatusEnum) : undefined;
}

function toCategory(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  const lo = v.trim().toLowerCase();
  return (VALID_CATEGORIES as readonly string[]).includes(lo) ? lo : undefined;
}

/** Resolve display names for a set of author (User) ids → "First Last". */
async function resolveAuthors(authorIds: string[], db: PrismaClient): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const ids = [...new Set(authorIds.filter(Boolean))];
  if (ids.length === 0) return map;

  const employees = await db.employee.findMany({
    where: { userId: { in: ids } },
    select: { userId: true, firstName: true, lastName: true },
  });
  for (const e of employees) {
    if (e.userId) map.set(e.userId, `${e.firstName} ${e.lastName}`.trim());
  }
  // Fall back to the User.name for any login without an employee record.
  const missing = ids.filter((id) => !map.has(id));
  if (missing.length > 0) {
    const users = await db.user.findMany({ where: { id: { in: missing } }, select: { id: true, name: true, email: true } });
    for (const u of users) map.set(u.id, u.name || u.email || 'Unknown');
  }
  return map;
}

type ReactionInfo = { counts: Map<string, Record<string, number>>; mine: Map<string, string[]> };

async function loadReactions(ids: string[], userId: string | undefined, db: PrismaClient): Promise<ReactionInfo> {
  const counts = new Map<string, Record<string, number>>();
  const mine = new Map<string, string[]>();
  if (ids.length === 0) return { counts, mine };
  const rows = await db.announcementReaction.findMany({
    where: { announcementId: { in: ids } },
    select: { announcementId: true, emoji: true, userId: true },
  });
  for (const r of rows) {
    const c = counts.get(r.announcementId) ?? {};
    c[r.emoji] = (c[r.emoji] ?? 0) + 1;
    counts.set(r.announcementId, c);
    if (userId && r.userId === userId) mine.set(r.announcementId, [...(mine.get(r.announcementId) ?? []), r.emoji]);
  }
  return { counts, mine };
}

function serialize(row: any, authorName: string, reactions?: ReactionInfo): AnnouncementRow {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    category: row.category,
    audience: row.audience,
    pinToTop: row.pinToTop,
    status: row.status === 'SCHEDULED' && new Date(row.publishDate) <= new Date() ? 'published' : String(row.status).toLowerCase(),
    author: authorName || 'Unknown',
    authorId: row.authorId ?? null,
    publishDate: (row.publishDate instanceof Date ? row.publishDate : new Date(row.publishDate)).toISOString(),
    views: row.viewsCount ?? 0,
    reactions: row.reactionsCount ?? 0,
    reactionCounts: reactions?.counts.get(row.id) ?? {},
    myReactions: reactions?.mine.get(row.id) ?? [],
    createdAt: (row.createdAt instanceof Date ? row.createdAt : new Date(row.createdAt)).toISOString(),
    updatedAt: (row.updatedAt instanceof Date ? row.updatedAt : new Date(row.updatedAt)).toISOString(),
  };
}

export interface AnnouncementFilters {
  status?: string;
  category?: string;
  search?: string;
}

export const announcementService = {
  async list(filters: AnnouncementFilters, reader: AnnouncementReader, workspaceId: string, db: PrismaClient): Promise<AnnouncementRow[]> {
    const where: any = { workspaceId, deletedAt: null, ...(await visibleAnnouncements(reader, workspaceId, db)) };
    const status = toStatusEnum(filters.status);
    if (status) where.status = status;
    const category = toCategory(filters.category);
    if (category) where.category = category;
    if (filters.search) {
      where.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { body: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const rows = await db.announcement.findMany({
      where,
      orderBy: [{ pinToTop: 'desc' }, { publishDate: 'desc' }],
      take: 200,
    });
    const [authors, reactions] = await Promise.all([
      resolveAuthors(rows.map((r: any) => r.authorId).filter(Boolean), db),
      loadReactions(rows.map((r: any) => r.id), reader.userId, db),
    ]);
    return rows.map((r: any) => serialize(r, authors.get(r.authorId) ?? '', reactions));
  },

  async getById(id: string, reader: AnnouncementReader, workspaceId: string, db: PrismaClient): Promise<AnnouncementRow | null> {
    const row = await db.announcement.findFirst({ where: { id, workspaceId, deletedAt: null, ...(await visibleAnnouncements(reader, workspaceId, db)) } });
    if (!row) return null;
    const [authors, reactions] = await Promise.all([
      resolveAuthors([(row as any).authorId].filter(Boolean), db),
      loadReactions([row.id], reader.userId, db),
    ]);
    return serialize(row, authors.get((row as any).authorId) ?? '', reactions);
  },

  async create(input: any, actor: AnnouncementActor, db: PrismaClient): Promise<AnnouncementRow> {
    const status = toStatusEnum(input.status) ?? 'PUBLISHED';
    const category = toCategory(input.category) ?? 'news';
    const publishDate =
      input.publishDate && !Number.isNaN(new Date(input.publishDate).getTime())
        ? new Date(input.publishDate)
        : new Date();
    // "Publish now" means now, whatever date was left in the form.
    if (status === 'PUBLISHED' && publishDate > new Date()) publishDate.setTime(Date.now());

    const row = await db.announcement.create({
      data: {
        workspaceId: actor.workspaceId,
        title: String(input.title ?? '').trim(),
        body: String(input.body ?? input.content ?? ''),
        category,
        audience: typeof input.audience === 'string' && input.audience ? input.audience : 'all',
        pinToTop: !!(input.pinToTop ?? input.pin),
        status,
        authorId: actor.userId,
        publishDate,
      },
    });
    const authors = await resolveAuthors([actor.userId], db);
    return serialize(row, authors.get(actor.userId) ?? '');
  },

  async update(id: string, patch: any, workspaceId: string, db: PrismaClient): Promise<AnnouncementRow | null> {
    // The update-by-id below is safe only because this guard proves the row
    // belongs to the caller's workspace.
    const existing = await db.announcement.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) return null;

    const data: any = {};
    if (patch.title !== undefined) data.title = String(patch.title).trim();
    if (patch.body !== undefined || patch.content !== undefined) data.body = String(patch.body ?? patch.content);
    if (patch.category !== undefined) {
      const c = toCategory(patch.category);
      if (c) data.category = c;
    }
    if (patch.audience !== undefined) data.audience = patch.audience || 'all';
    if (patch.pinToTop !== undefined || patch.pin !== undefined) data.pinToTop = !!(patch.pinToTop ?? patch.pin);
    if (patch.status !== undefined) {
      const s = toStatusEnum(patch.status);
      if (s) {
        data.status = s;
      }
    }
    // Going live stamps the moment it did, whatever date the draft or schedule carried.
    if (data.status === 'PUBLISHED' && (existing as any).status !== 'PUBLISHED') {
      data.publishDate = new Date();
    } else if (patch.publishDate !== undefined && !Number.isNaN(new Date(patch.publishDate).getTime())) {
      data.publishDate = new Date(patch.publishDate);
    }
    // Support archive/restore via generic PATCH { archivedAt } / { deletedAt: null }.
    if (patch.archivedAt !== undefined && patch.archivedAt !== null) data.status = 'ARCHIVED';
    if (patch.deletedAt === null || patch.archivedAt === null) {
      data.deletedAt = null;
      if (patch.status === undefined && (existing as any).status === 'ARCHIVED') data.status = 'DRAFT';
    }

    const row = await db.announcement.update({ where: { id }, data });
    const authors = await resolveAuthors([(row as any).authorId].filter(Boolean), db);
    return serialize(row, authors.get((row as any).authorId) ?? '');
  },

  /** Soft delete. */
  async remove(id: string, workspaceId: string, db: PrismaClient): Promise<boolean> {
    const existing = await db.announcement.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) return false;
    await db.announcement.update({ where: { id }, data: { deletedAt: new Date() } });
    return true;
  },

  async duplicate(id: string, actor: AnnouncementActor, db: PrismaClient): Promise<AnnouncementRow | null> {
    const src = await db.announcement.findFirst({
      where: { id, workspaceId: actor.workspaceId, deletedAt: null },
    });
    if (!src) return null;
    const row = await db.announcement.create({
      data: {
        workspaceId: actor.workspaceId,
        title: `${(src as any).title} (Copy)`,
        body: (src as any).body,
        category: (src as any).category,
        audience: (src as any).audience,
        pinToTop: false,
        status: 'DRAFT',
        authorId: actor.userId,
        publishDate: new Date(),
      },
    });
    const authors = await resolveAuthors([actor.userId], db);
    return serialize(row, authors.get(actor.userId) ?? '');
  },

  async bulk(ids: string[], action: string, workspaceId: string, db: PrismaClient): Promise<number> {
    if (!Array.isArray(ids) || ids.length === 0) return 0;
    // workspaceId is load-bearing: without it an id list could delete or archive
    // announcements belonging to any other workspace in the tenant.
    const where = { id: { in: ids }, workspaceId, deletedAt: null } as any;
    if (action === 'delete') {
      const r = await db.announcement.updateMany({ where, data: { deletedAt: new Date() } });
      return r.count;
    }
    if (action === 'archive' || action === 'disable') {
      const r = await db.announcement.updateMany({ where, data: { status: 'ARCHIVED' } });
      return r.count;
    }
    if (action === 'restore' || action === 'enable') {
      const r = await db.announcement.updateMany({
        where: { id: { in: ids }, workspaceId },
        data: { deletedAt: null, status: 'PUBLISHED' },
      });
      return r.count;
    }
    return 0;
  },

  /** Record a unique view for the actor, keeping the aggregate counter in sync. */
  async recordView(id: string, actor: AnnouncementActor, reader: AnnouncementReader, db: PrismaClient): Promise<number | null> {
    const existing = await db.announcement.findFirst({
      where: { id, workspaceId: actor.workspaceId, deletedAt: null, ...(await visibleAnnouncements(reader, actor.workspaceId, db)) },
    });
    if (!existing) return null;
    try {
      await db.announcementView.create({
        data: {
          workspaceId: actor.workspaceId,
          announcementId: id,
          userId: actor.userId,
          departmentId: actor.departmentId ?? null,
        },
      });
      const updated = await db.announcement.update({
        where: { id },
        data: { viewsCount: { increment: 1 } },
        select: { viewsCount: true },
      });
      return updated.viewsCount;
    } catch {
      // Unique violation → already viewed by this user; return current count.
      const cur = await db.announcement.findUnique({ where: { id }, select: { viewsCount: true } });
      return cur?.viewsCount ?? (existing as any).viewsCount ?? 0;
    }
  },

  /** Toggle a reaction for the actor; returns the new total reaction count + whether it's now active. */
  async react(
    id: string,
    emoji: string,
    actor: AnnouncementActor,
    reader: AnnouncementReader,
    db: PrismaClient,
  ): Promise<{ reactions: number; reacted: boolean } | null> {
    const existing = await db.announcement.findFirst({
      where: { id, workspaceId: actor.workspaceId, deletedAt: null, ...(await visibleAnnouncements(reader, actor.workspaceId, db)) },
    });
    if (!existing) return null;
    const safeEmoji = (REACTION_EMOJIS as readonly string[]).includes(emoji) ? emoji : '❤️';

    const prior = await db.announcementReaction.findUnique({
      where: { announcementId_userId_emoji: { announcementId: id, userId: actor.userId, emoji: safeEmoji } },
    });

    let reacted: boolean;
    if (prior) {
      await db.announcementReaction.delete({ where: { id: prior.id } });
      reacted = false;
    } else {
      await db.announcementReaction.create({
        data: { workspaceId: actor.workspaceId, announcementId: id, userId: actor.userId, emoji: safeEmoji },
      });
      reacted = true;
    }
    const reactions = await db.announcementReaction.count({ where: { announcementId: id } });
    await db.announcement.update({ where: { id }, data: { reactionsCount: reactions } });
    return { reactions, reacted };
  },

  /** Analytics for the Analytics tab — all derived from real engagement rows. */
  async analytics(workspaceId: string, db: PrismaClient): Promise<{
    totals: {
      published: number;
      scheduled: number;
      drafts: number;
      archived: number;
      totalViews: number;
      totalReactions: number;
      viewsAvg: number;
    };
    viewsTrend: { d: string; v: number }[];
    reachByDept: { name: string; value: number }[];
    reactionBreakdown: { name: string; emoji: string; value: number }[];
  }> {
    // Performance Optimization: Replace 4 individual status count queries with a single GROUP BY query.
    // Reduces database round-trips from 4 to 1 when computing status metrics for analytics.
    const statusGroups = await db.announcement.groupBy({
      by: ['status'],
      where: { workspaceId, deletedAt: null },
      _count: { _all: true },
    });
    const statusCounts = new Map(statusGroups.map((g) => [g.status, g._count._all]));
    const published = statusCounts.get('PUBLISHED') ?? 0;
    const scheduled = statusCounts.get('SCHEDULED') ?? 0;
    const drafts = statusCounts.get('DRAFT') ?? 0;
    const archived = statusCounts.get('ARCHIVED') ?? 0;

    const agg = await db.announcement.aggregate({
      where: { workspaceId, deletedAt: null },
      _sum: { viewsCount: true, reactionsCount: true },
    });
    const totalViews = agg._sum.viewsCount ?? 0;
    const totalReactions = agg._sum.reactionsCount ?? 0;

    // Views over the last 8 days from real view rows.
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - 7);
    const recentViews = await db.announcementView.findMany({
      where: { workspaceId, createdAt: { gte: since } },
      select: { createdAt: true },
    });
    const buckets: { key: string; d: string; v: number }[] = [];
    for (let i = 7; i >= 0; i--) {
      const day = new Date();
      day.setHours(0, 0, 0, 0);
      day.setDate(day.getDate() - i);
      buckets.push({
        key: day.toDateString(),
        d: day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        v: 0,
      });
    }
    const bucketByKey = new Map(buckets.map((b) => [b.key, b]));
    for (const v of recentViews) {
      const key = new Date(v.createdAt).toDateString(); // local day, like the buckets
      const b = bucketByKey.get(key);
      if (b) b.v += 1;
    }
    const viewsTrend = buckets.map((b) => ({ d: b.d, v: b.v }));

    // Reach by department from real view rows.
    const deptGroups = await db.announcementView.groupBy({
      by: ['departmentId'],
      where: { workspaceId },
      _count: { _all: true },
    });
    const deptIds = deptGroups.map((g) => g.departmentId).filter((x): x is string => !!x);
    const depts = deptIds.length
      ? await db.department.findMany({
          where: { id: { in: deptIds }, workspaceId },
          select: { id: true, name: true },
        })
      : [];
    const deptNameById = new Map(depts.map((d) => [d.id, d.name]));
    const reachByDept = deptGroups
      .map((g) => ({
        name: g.departmentId ? deptNameById.get(g.departmentId) ?? 'Unknown' : 'Unassigned',
        value: g._count._all,
      }))
      .sort((a, b) => b.value - a.value);

    // Reaction breakdown by emoji from real reaction rows.
    const reactionGroups = await db.announcementReaction.groupBy({
      by: ['emoji'],
      where: { workspaceId },
      _count: { _all: true },
    });
    const EMOJI_LABEL: Record<string, string> = {
      '🚀': 'Rocket',
      '❤️': 'Heart',
      '🎉': 'Party',
      '👍': 'Thumbs',
      '🙌': 'Hands',
      '🧘': 'Wellness',
    };
    const reactionBreakdown = reactionGroups
      .map((g) => ({
        emoji: g.emoji,
        name: `${g.emoji} ${EMOJI_LABEL[g.emoji] ?? 'Reaction'}`,
        value: g._count._all,
      }))
      .sort((a, b) => b.value - a.value);

    return {
      totals: {
        published,
        scheduled,
        drafts,
        archived,
        totalViews,
        totalReactions,
        viewsAvg: published > 0 ? Math.round((totalViews / published) * 10) / 10 : 0,
      },
      viewsTrend,
      reachByDept,
      reactionBreakdown,
    };
  },
};
