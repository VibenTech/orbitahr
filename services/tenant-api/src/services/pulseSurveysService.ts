import { randomUUID } from 'crypto';
import type { PrismaClient } from '@prisma/tenant-client';
import { NotificationService } from './notificationService';
import { audiencesOf, membersOfAudience } from '../utils/audience';
import { calendarDay, getWorkspaceTimezone } from '../utils/workspaceTime';

const notificationService = new NotificationService();

/** Fewest responses a department needs before its score is shown. */
const MIN_GROUP_RESPONSES = 3;

export interface SurveyInput {
  name?: string;
  title?: string;
  audience?: string;
  deadline: string | Date;
  isAnonymous?: boolean;
  anonymous?: boolean;
  status?: 'DRAFT' | 'ACTIVE' | 'CLOSED';
}

const SURVEY_STATUSES = ['DRAFT', 'ACTIVE', 'CLOSED'] as const;

function parseStatus(value: unknown): (typeof SURVEY_STATUSES)[number] {
  const status = SURVEY_STATUSES.find((s) => s === String(value).toUpperCase());
  if (!status) throw new Error(`Status must be one of: ${SURVEY_STATUSES.join(', ')}`);
  return status;
}

/** The last day to answer. A survey that can be answered needs one that hasn't passed. */
async function assertDeadlineAhead(deadline: Date, workspaceId: string, db: PrismaClient): Promise<void> {
  if (deadline < calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db))) {
    throw new Error('The response deadline cannot be in the past');
  }
}

function parseDeadline(value: unknown): Date {
  const deadline = value ? new Date(value as string) : new Date(NaN);
  if (Number.isNaN(deadline.getTime())) throw new Error('Choose a response deadline');
  return deadline;
}

export class PulseSurveysService {
  private formatSurvey(s: any) {
    return {
      id: s.id,
      title: s.name,
      name: s.name,
      audience: s.audience,
      startsAt: s.createdAt.toISOString(),
      endsAt: s.deadline.toISOString(),
      deadline: s.deadline.toISOString(),
      isAnonymous: s.isAnonymous,
      status: s.status,
      createdById: s.workspaceId,
      responsesCount: s._count?.responses ?? s.responses?.length ?? 0,
    };
  }

  async list(workspaceId: string, db: PrismaClient) {
    const surveys = await db.teamPulseSurvey.findMany({
      where: { workspaceId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { responses: true },
        },
      },
    });
    return surveys.map((s) => this.formatSurvey(s));
  }

  async getById(id: string, workspaceId: string, db: PrismaClient) {
    const s = await db.teamPulseSurvey.findFirst({
      where: { id, workspaceId, deletedAt: null },
      include: {
        _count: {
          select: { responses: true },
        },
      },
    });
    return s ? this.formatSurvey(s) : null;
  }

  async create(input: SurveyInput, workspaceId: string, db: PrismaClient) {
    const surveyName = input.name || input.title || 'New Pulse Survey';
    const isAnon = input.isAnonymous !== undefined ? input.isAnonymous : (input.anonymous !== undefined ? input.anonymous : true);
    const deadlineDate = parseDeadline(input.deadline);
    await assertDeadlineAhead(deadlineDate, workspaceId, db);

    const s = await db.teamPulseSurvey.create({
      data: {
        id: randomUUID(),
        workspaceId,
        name: surveyName,
        audience: input.audience || 'all',
        deadline: deadlineDate,
        isAnonymous: isAnon,
        status: parseStatus(input.status ?? 'ACTIVE'),
      },
    });
    if (s.status === 'ACTIVE') this.inviteAudience(s, db);
    return this.formatSurvey(s);
  }

  async update(id: string, workspaceId: string, patch: Record<string, any>, db: PrismaClient) {
    const existing = await db.teamPulseSurvey.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) throw new Error('Survey not found');

    const data: any = {};
    if (patch.name !== undefined || patch.title !== undefined) {
      data.name = patch.name || patch.title;
    }
    if (patch.audience !== undefined) data.audience = patch.audience;
    if (patch.deadline !== undefined) data.deadline = parseDeadline(patch.deadline);
    if (patch.endsAt !== undefined) data.deadline = parseDeadline(patch.endsAt);
    if (data.deadline && data.deadline.getTime() !== existing.deadline.getTime()) await assertDeadlineAhead(data.deadline, workspaceId, db);
    if (patch.isAnonymous !== undefined) data.isAnonymous = patch.isAnonymous;
    if (patch.anonymous !== undefined) data.isAnonymous = patch.anonymous;
    if (patch.status !== undefined) data.status = parseStatus(patch.status);
    if (patch.deletedAt !== undefined) data.deletedAt = patch.deletedAt;
    if (typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const s = await db.teamPulseSurvey.update({
      where: { id },
      data,
    });
    if (s.status === 'ACTIVE' && existing.status === 'DRAFT') this.inviteAudience(s, db);
    return this.formatSurvey(s);
  }

  /** Surveys this employee can still answer: open, addressed to them, not answered yet. */
  async listOpenFor(reader: { employeeId: string | null; departmentId: string | null }, workspaceId: string, db: PrismaClient) {
    if (!reader.employeeId) return [];
    const [audiences, timezone] = await Promise.all([audiencesOf(reader, workspaceId, db), getWorkspaceTimezone(workspaceId, db)]);
    const surveys = await db.teamPulseSurvey.findMany({
      where: {
        workspaceId,
        deletedAt: null,
        status: 'ACTIVE',
        deadline: { gte: calendarDay(new Date(), timezone) },
        OR: audiences.map((audience) => ({ audience: { equals: audience, mode: 'insensitive' as const } })),
        responses: { none: { employeeId: reader.employeeId } },
      },
      select: { id: true, name: true, deadline: true, isAnonymous: true },
      orderBy: { deadline: 'asc' },
    });
    return surveys.map((s) => ({ ...s, deadline: s.deadline.toISOString() }));
  }

  /** Ask the survey's audience to answer it. Fire-and-forget. */
  private inviteAudience(survey: { id: string; name: string; audience: string; workspaceId: string }, db: PrismaClient): void {
    db.user
      .findMany({ where: membersOfAudience(survey.audience, survey.workspaceId), select: { id: true } })
      .then((users) => notificationService.surveyLaunched(users.map((u) => u.id), survey.id, survey.name, db))
      .catch(() => {});
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient) {
    const existing = await db.teamPulseSurvey.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) throw new Error('Survey not found');

    await db.teamPulseSurvey.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    return { id };
  }

  async duplicate(id: string, workspaceId: string, db: PrismaClient) {
    const existing = await db.teamPulseSurvey.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) throw new Error('Survey not found');

    const deadline = new Date();
    deadline.setDate(deadline.getDate() + 14); // 2 weeks from now

    const s = await db.teamPulseSurvey.create({
      data: {
        id: randomUUID(),
        workspaceId,
        name: `${existing.name} (Copy)`,
        audience: existing.audience,
        deadline,
        isAnonymous: existing.isAnonymous,
        status: 'DRAFT',
      },
    });
    return this.formatSurvey(s);
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient) {
    if (action === 'restore') {
      const res = await db.teamPulseSurvey.updateMany({
        where: { id: { in: ids }, workspaceId },
        data: { deletedAt: null },
      });
      return res.count;
    }
    if (action === 'archive' || action === 'delete') {
      const res = await db.teamPulseSurvey.updateMany({
        where: { id: { in: ids }, workspaceId, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      return res.count;
    }
    return 0;
  }

  // --- Statistics and Summary Aggregations ---
  async getSummary(workspaceId: string, db: PrismaClient) {
    // 1. Fetch counts
    const surveys = await db.teamPulseSurvey.findMany({
      where: { workspaceId, deletedAt: null },
      include: {
        responses: {
          include: {
            employee: {
              include: {
                department: true,
              },
            },
            survey: true,
          },
        },
      },
    });

    const activeSurveys = surveys.filter((s) => s.status === 'ACTIVE').length;
    const closedSurveys = surveys.filter((s) => s.status === 'CLOSED').length;
    const allResponses = surveys
      .flatMap((s) => s.responses)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    // Average score scaled to 100, or null when nobody has answered: every
    // figure here is measured, never estimated, so "no data" must stay visible.
    const scoreOf = (rows: { score: number }[]) =>
      rows.length ? Math.round((rows.reduce((sum, r) => sum + r.score, 0) / rows.length) * 10) : null;
    // A group average identifies the people in it when there are only one or two.
    const groupScore = (rows: { score: number }[]) => (rows.length >= MIN_GROUP_RESPONSES ? scoreOf(rows) : null);

    const engagementScore = scoreOf(allResponses);

    // Points gained or lost: the last 30 days against the 30 before them.
    const now = new Date();
    const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const recentScore = scoreOf(allResponses.filter((r) => r.createdAt >= daysAgo(30)));
    const previousScore = scoreOf(allResponses.filter((r) => r.createdAt >= daysAgo(60) && r.createdAt < daysAgo(30)));
    const scoreChange = recentScore !== null && previousScore !== null ? recentScore - previousScore : null;

    const months = Array.from({ length: 6 }, (_, i) => {
      const start = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - 4 + i, 1);
      return {
        m: start.toLocaleDateString('en-US', { month: 'short' }),
        responses: allResponses.filter((r) => r.createdAt >= start && r.createdAt < end),
      };
    });

    const sentimentTimeline = months.map(({ m, responses }) => {
      const share = (matches: (score: number) => boolean) =>
        responses.length ? Math.round((responses.filter((r) => matches(r.score)).length / responses.length) * 100) : null;
      return {
        m,
        positive: share((score) => score >= 9),
        neutral: share((score) => score >= 7 && score <= 8),
        negative: share((score) => score <= 6),
      };
    });

    // 6. Comments feed
    const responsesWithComments = allResponses.filter((r) => r.comments?.trim());
    const comments = responsesWithComments.slice(0, 10).map((r) => {
      const isAnon = r.survey.isAnonymous;
      const author = isAnon ? 'Anonymous' : (r.employee ? `${r.employee.firstName} ${r.employee.lastName}` : 'Anonymous');
      // A department can identify a respondent in a small team, so anonymous surveys hide it too.
      const dept = isAnon ? 'Undisclosed' : (r.employee?.department?.name || 'Undisclosed');
      const tone = r.score >= 9 ? 'positive' : r.score >= 7 ? 'neutral' : 'negative';

      // Calculate a readable relative time
      const diffMs = now.getTime() - r.createdAt.getTime();
      const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
      let timeLabel = 'Just now';
      if (diffHrs >= 48) {
        timeLabel = `${Math.floor(diffHrs / 24)} days ago`;
      } else if (diffHrs >= 24) {
        timeLabel = 'Yesterday';
      } else if (diffHrs >= 1) {
        timeLabel = `${diffHrs} hr ago`;
      } else {
        const diffMins = Math.floor(diffMs / (1000 * 60));
        if (diffMins >= 1) timeLabel = `${diffMins} min ago`;
      }

      return {
        id: r.id,
        author,
        dept,
        tone,
        text: r.comments!,
        time: timeLabel,
        survey: r.survey.name,
      };
    });

    // 7. Word Cloud / Top Themes from comments
    let topThemes: { text: string; weight: number; tone: 'success' | 'primary' | 'warning' | 'info' }[] = [];
    if (responsesWithComments.length > 0) {
      // Simple word cloud extractor
      const stopWords = new Set(['the', 'and', 'a', 'to', 'of', 'in', 'is', 'that', 'it', 'for', 'on', 'with', 'as', 'this', 'was', 'i', 'we', 'you', 'they', 'have', 'been', 'would', 'very']);
      const wordCounts: Record<string, { count: number; totalScore: number }> = {};

      responsesWithComments.forEach((r) => {
        const textWords = r.comments!
          .toLowerCase()
          .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, '')
          .split(/\s+/);
        
        textWords.forEach((word) => {
          if (word.length > 4 && !stopWords.has(word)) {
            if (!wordCounts[word]) wordCounts[word] = { count: 0, totalScore: 0 };
            wordCounts[word].count += 1;
            wordCounts[word].totalScore += r.score;
          }
        });
      });

      const sortedWords = Object.entries(wordCounts)
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 20);

      topThemes = sortedWords.map(([text, stats]) => {
        const avgScore = stats.totalScore / stats.count;
        const tone = avgScore >= 8.5 ? 'success' : avgScore >= 6.5 ? 'primary' : 'warning';
        const weight = Math.min(5, Math.max(1, Math.round(stats.count)));
        return { text, weight, tone };
      });
    }

    // Departments large enough to report on without singling anyone out.
    const inDepartment = (name: string, rows: typeof allResponses) => rows.filter((r) => r.employee?.department?.name === name);
    const departments = [...new Set(allResponses.flatMap((r) => r.employee?.department?.name ?? []))]
      .map((name) => ({ name, score: groupScore(inDepartment(name, allResponses)), responses: inDepartment(name, allResponses).length }))
      .flatMap((d) => (d.score === null ? [] : [{ ...d, score: d.score }]))
      .sort((a, b) => b.score - a.score);

    const departmentTrends = months.map(({ m, responses }) => ({
      m,
      scores: Object.fromEntries(departments.map((d) => [d.name, groupScore(inDepartment(d.name, responses))])),
    }));

    const [lastMonth, thisMonth] = departmentTrends.slice(-2);
    const biggestMovers = departments
      .flatMap(({ name }) => {
        const before = lastMonth!.scores[name];
        const after = thisMonth!.scores[name];
        return before == null || after == null || before === after ? [] : [{ dept: name, delta: after - before }];
      })
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 5);

    return {
      engagementScore,
      responseCount: allResponses.length,
      activeSurveys,
      closedSurveys,
      scoreChange,
      departments,
      sentimentTimeline,
      topThemes,
      comments,
      departmentTrends,
      biggestMovers,
    };
  }
}

export const pulseSurveysService = new PulseSurveysService();
