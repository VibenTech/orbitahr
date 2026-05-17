import { randomUUID } from 'crypto';
import type { PrismaClient } from '@prisma/tenant-client';

export function activePulseSurveyWhere(): Record<string, unknown> {
  return {
    isActive: true,
    OR: [{ closesAt: null }, { closesAt: { gt: new Date() } }],
  };
}

export type PulseSurveySummary = {
  id: string;
  title: string;
  prompt: string | null;
  closesAt: Date | null;
  createdAt: Date;
};

export class PulseService {
  async getCurrentForUser(db: PrismaClient, userId: string) {
    const survey: PulseSurveySummary | null = await db.pulseSurvey.findFirst({
      where: activePulseSurveyWhere(),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        title: true,
        prompt: true,
        closesAt: true,
        createdAt: true,
      },
    });
    if (!survey) return { survey: null as PulseSurveySummary | null, alreadyResponded: false };

    const existing = await db.pulseSurveyResponse.findUnique({
      where: { surveyId_userId: { surveyId: survey.id, userId } },
      select: { id: true },
    });
    return { survey, alreadyResponded: !!existing };
  }

  async resolveSurveyIdForResponse(
    db: PrismaClient,
    surveyId: string | undefined,
  ): Promise<{ surveyId: string } | { error: 'no_active' | 'not_open' }> {
    if (!surveyId) {
      const s = await db.pulseSurvey.findFirst({
        where: activePulseSurveyWhere(),
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      });
      if (!s) return { error: 'no_active' };
      return { surveyId: s.id };
    }
    const s = await db.pulseSurvey.findFirst({
      where: { id: surveyId, ...activePulseSurveyWhere() },
      select: { id: true },
    });
    if (!s) return { error: 'not_open' };
    return { surveyId: s.id };
  }

  createResponse(db: PrismaClient, surveyId: string, userId: string, score: number, comment: string | null) {
    return db.pulseSurveyResponse.create({
      data: {
        id: randomUUID(),
        surveyId,
        userId,
        score,
        comment,
      },
    });
  }

  openSurvey(
    db: PrismaClient,
    params: { createdById: string; title: string; prompt: string | null; closesAt: Date | null },
  ) {
    return db.$transaction(async (tx) => {
      await tx.pulseSurvey.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });
      return tx.pulseSurvey.create({
        data: {
          id: randomUUID(),
          title: params.title,
          prompt: params.prompt,
          closesAt: params.closesAt,
          isActive: true,
          createdById: params.createdById,
        },
      });
    });
  }

  async getSurveyStats(db: PrismaClient, surveyIdQuery: string | undefined) {
    const survey = surveyIdQuery
      ? await db.pulseSurvey.findUnique({ where: { id: surveyIdQuery } })
      : await db.pulseSurvey.findFirst({ orderBy: { createdAt: 'desc' } });

    if (!survey) {
      return {
        survey: null as null,
        total: 0,
        promoters: 0,
        passives: 0,
        detractors: 0,
        enps: null as number | null,
      };
    }

    const responses = await db.pulseSurveyResponse.findMany({
      where: { surveyId: survey.id },
      select: { score: true },
    });

    let promoters = 0;
    let passives = 0;
    let detractors = 0;
    for (const r of responses) {
      if (r.score >= 9) promoters += 1;
      else if (r.score >= 7) passives += 1;
      else detractors += 1;
    }
    const total = responses.length;
    const enps = total === 0 ? null : Math.round(((promoters - detractors) / total) * 100);

    return {
      survey: {
        id: survey.id,
        title: survey.title,
        prompt: survey.prompt,
        isActive: survey.isActive,
        closesAt: survey.closesAt,
        createdAt: survey.createdAt,
      },
      total,
      promoters,
      passives,
      detractors,
      enps,
    };
  }
}

export const pulseService = new PulseService();
