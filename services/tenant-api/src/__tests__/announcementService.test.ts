import { describe, it, expect, mock } from 'bun:test';
import { announcementService } from '../services/announcementService';

describe('announcementService', () => {
  it('analytics computes totals correctly with consolidated groupBy query', async () => {
    const db: any = {
      announcement: {
        groupBy: mock(async () => [
          { status: 'PUBLISHED', _count: { _all: 10 } },
          { status: 'DRAFT', _count: { _all: 3 } },
          { status: 'SCHEDULED', _count: { _all: 2 } },
          { status: 'ARCHIVED', _count: { _all: 1 } },
        ]),
        aggregate: mock(async () => ({
          _sum: { viewsCount: 100, reactionsCount: 25 },
        })),
      },
      announcementView: {
        findMany: mock(async () => []),
        groupBy: mock(async () => [
          { departmentId: 'd1', _count: { _all: 15 } },
        ]),
      },
      department: {
        findMany: mock(async () => [
          { id: 'd1', name: 'Engineering' },
        ]),
      },
      announcementReaction: {
        groupBy: mock(async () => [
          { emoji: '🚀', _count: { _all: 12 } },
          { emoji: '❤️', _count: { _all: 13 } },
        ]),
      },
    };

    const res = await announcementService.analytics('ws-1', db);

    // Verify groupBy was called once for status counts
    expect(db.announcement.groupBy).toHaveBeenCalledTimes(1);
    expect(db.announcement.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: { workspaceId: 'ws-1', deletedAt: null },
      _count: { _all: true },
    });

    // Verify calculated totals
    expect(res.totals.published).toBe(10);
    expect(res.totals.drafts).toBe(3);
    expect(res.totals.scheduled).toBe(2);
    expect(res.totals.archived).toBe(1);
    expect(res.totals.totalViews).toBe(100);
    expect(res.totals.totalReactions).toBe(25);
    expect(res.totals.viewsAvg).toBe(10); // 100 / 10 published

    // Verify reach by department and reaction breakdown
    expect(res.reachByDept.length).toBe(1);
    expect(res.reachByDept[0]).toEqual({ name: 'Engineering', value: 15 });
    expect(res.reactionBreakdown.length).toBe(2);
  });

  it('list returns normalized announcement rows with authors', async () => {
    const db: any = {
      announcement: {
        findMany: mock(async () => [
          {
            id: 'a1',
            title: 'Company News',
            body: 'Welcome!',
            category: 'news',
            audience: 'all',
            pinToTop: true,
            status: 'PUBLISHED',
            authorId: 'u1',
            publishDate: new Date('2026-01-01'),
            viewsCount: 5,
            reactionsCount: 2,
            createdAt: new Date('2026-01-01'),
            updatedAt: new Date('2026-01-01'),
          },
        ]),
      },
      employee: {
        findMany: mock(async () => [
          { userId: 'u1', firstName: 'Alice', lastName: 'Smith' },
        ]),
      },
      user: {
        findMany: mock(async () => []),
      },
    };

    const rows = await announcementService.list({}, 'ws-1', db);
    expect(rows.length).toBe(1);
    expect(rows[0].id).toBe('a1');
    expect(rows[0].title).toBe('Company News');
    expect(rows[0].status).toBe('published');
    expect(rows[0].author).toBe('Alice Smith');
  });
});
