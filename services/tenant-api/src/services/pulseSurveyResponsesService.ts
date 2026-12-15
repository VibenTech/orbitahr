import { randomUUID } from 'crypto';
import type { PrismaClient } from '@prisma/tenant-client';
import { audiencesOf } from '../utils/audience';
import { NotificationService } from './notificationService';
import { calendarDay, getWorkspaceTimezone } from '../utils/workspaceTime';

/** A pulse response problem the caller can fix — answered with 400/404, not 500. */
export class PulseResponseError extends Error {
  constructor(message: string, readonly statusCode: 400 | 404 = 400) {
    super(message);
  }
}

const RESPONSE_INCLUDE = {
  employee: { include: { department: true } },
  survey: true,
} as const;

type ResponseRow = {
  employeeId: string | null;
  employee: unknown;
  survey: { isAnonymous: boolean } | null;
  [k: string]: unknown;
};

/**
 * Anonymous surveys must not reveal who answered. The respondent is still
 * stored (that is how a second response is refused), so it has to be stripped
 * on the way out — previously list/getById returned the full employee record
 * for every response regardless of the survey's isAnonymous flag.
 */
function maskAnonymous<T extends ResponseRow>(row: T): T {
  if (!row.survey?.isAnonymous) return row;
  return { ...row, employeeId: null, employee: null };
}

const sentimentOf = (score: number) => (score >= 9 ? 'positive' : score >= 7 ? 'neutral' : 'negative');

export class PulseSurveyResponsesService {
  async list(workspaceId: string, db: PrismaClient) {
    const rows = await db.teamPulseResponse.findMany({
      where: { survey: { workspaceId } },
      include: RESPONSE_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => maskAnonymous(r as unknown as ResponseRow));
  }

  async getById(id: string, workspaceId: string, db: PrismaClient) {
    const row = await db.teamPulseResponse.findFirst({
      where: { id, survey: { workspaceId } },
      include: RESPONSE_INCLUDE,
    });
    return row ? maskAnonymous(row as unknown as ResponseRow) : null;
  }

  async create(
    input: { surveyId: string; userId: string; score: number; comment?: string | null },
    workspaceId: string,
    db: PrismaClient,
  ) {
    const score = Number(input.score);
    if (!Number.isInteger(score) || score < 1 || score > 10) {
      throw new PulseResponseError('Score must be a whole number from 1 to 10');
    }
    if (!input.surveyId) throw new PulseResponseError('Survey is required');

    const survey = await db.teamPulseSurvey.findFirst({
      where: { id: input.surveyId, workspaceId, deletedAt: null },
      select: { id: true, name: true, status: true, deadline: true, audience: true },
    });
    if (!survey) throw new PulseResponseError('Survey not found', 404);
    if (survey.status !== 'ACTIVE') throw new PulseResponseError('This survey is not accepting responses');
    // The deadline is a day, and people can answer until that day ends.
    if (survey.deadline < calendarDay(new Date(), await getWorkspaceTimezone(workspaceId, db))) {
      throw new PulseResponseError('This survey has closed');
    }

    // The respondent's employee record in THIS workspace (a user can be an
    // employee in several workspaces).
    const employee = await db.employee.findFirst({
      where: { userId: input.userId, workspaceId, deletedAt: null },
      select: { id: true, departmentId: true },
    });
    if (!employee) throw new PulseResponseError('Employee record not found for user');
    const audiences = await audiencesOf({ employeeId: employee.id, departmentId: employee.departmentId }, workspaceId, db);
    if (!audiences.includes(survey.audience.toLowerCase())) throw new PulseResponseError('Survey not found', 404);

    const existing = await db.teamPulseResponse.findFirst({
      where: { surveyId: survey.id, employeeId: employee.id },
      select: { id: true },
    });
    if (existing) throw new PulseResponseError('You have already submitted a response for this survey');

    const response = await db.teamPulseResponse.create({
      data: {
        id: randomUUID(),
        surveyId: survey.id,
        employeeId: employee.id,
        score,
        sentiment: sentimentOf(score),
        comments: input.comment || null,
      },
      include: { survey: true },
    });
    // Answered: the "New survey for you" notice has done its job. Older notices
    // carry no survey link, so they're matched on the survey's name.
    await Promise.resolve()
      .then(() => db.notification.updateMany({
        where: {
          userId: input.userId,
          isRead: false,
          OR: [
            { actionUrl: NotificationService.surveyLink(survey.id) },
            { title: 'New survey for you', message: { startsWith: `"${survey.name}"` } },
          ],
        },
        data: { isRead: true },
      }))
      .catch(() => null); // a notice that can't be cleared mustn't fail the answer
    return response;
  }

  async update(id: string, workspaceId: string, patch: Record<string, any>, db: PrismaClient) {
    const existing = await db.teamPulseResponse.findFirst({ where: { id, survey: { workspaceId } }, select: { id: true } });
    if (!existing) throw new PulseResponseError('Response not found', 404);

    const data: any = {};
    if (patch.score !== undefined) {
      const score = Number(patch.score);
      if (!Number.isInteger(score) || score < 1 || score > 10) {
        throw new PulseResponseError('Score must be a whole number from 1 to 10');
      }
      data.score = score;
      data.sentiment = sentimentOf(score);
    }
    if (patch.comment !== undefined) data.comments = patch.comment;
    if (patch.comments !== undefined) data.comments = patch.comments;

    return db.teamPulseResponse.update({ where: { id }, data, include: { survey: true } });
  }

  async remove(id: string, workspaceId: string, db: PrismaClient) {
    const existing = await db.teamPulseResponse.findFirst({ where: { id, survey: { workspaceId } }, select: { id: true } });
    if (!existing) throw new PulseResponseError('Response not found', 404);
    await db.teamPulseResponse.delete({ where: { id } });
    return { id };
  }
}

export const pulseSurveyResponsesService = new PulseSurveyResponsesService();
