import { randomUUID } from 'crypto';
import type { PrismaClient } from '@prisma/tenant-client';

export class PulseSurveyResponsesService {
  async list(workspaceId: string, db: PrismaClient) {
    return db.teamPulseResponse.findMany({
      where: {
        survey: { workspaceId },
      },
      include: {
        employee: {
          include: {
            department: true,
          },
        },
        survey: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getById(id: string, db: PrismaClient) {
    return db.teamPulseResponse.findUnique({
      where: { id },
      include: {
        employee: {
          include: {
            department: true,
          },
        },
        survey: true,
      },
    });
  }

  async create(input: { surveyId: string; userId: string; score: number; comment?: string | null }, db: PrismaClient) {
    const employee = await db.employee.findFirst({
      where: { userId: input.userId, deletedAt: null },
      select: { id: true },
    });

    if (!employee) throw new Error('Employee record not found for user');

    // Prevent duplicate responses
    const existing = await db.teamPulseResponse.findFirst({
      where: {
        surveyId: input.surveyId,
        employeeId: employee.id,
      },
      select: { id: true },
    });
    if (existing) throw new Error('You have already submitted a response for this survey');

    const score = input.score;
    const sentiment = score >= 9 ? 'positive' : score >= 7 ? 'neutral' : 'negative';

    return db.teamPulseResponse.create({
      data: {
        id: randomUUID(),
        surveyId: input.surveyId,
        employeeId: employee.id,
        score,
        sentiment,
        comments: input.comment || null,
      },
      include: {
        survey: true,
      },
    });
  }

  async update(id: string, patch: Record<string, any>, db: PrismaClient) {
    const existing = await db.teamPulseResponse.findUnique({ where: { id } });
    if (!existing) throw new Error('Response not found');

    const data: any = {};
    if (patch.score !== undefined) {
      data.score = patch.score;
      data.sentiment = patch.score >= 9 ? 'positive' : patch.score >= 7 ? 'neutral' : 'negative';
    }
    if (patch.comment !== undefined) data.comments = patch.comment;
    if (patch.comments !== undefined) data.comments = patch.comments;

    return db.teamPulseResponse.update({
      where: { id },
      data,
      include: {
        survey: true,
      },
    });
  }

  async remove(id: string, db: PrismaClient) {
    const existing = await db.teamPulseResponse.findUnique({ where: { id } });
    if (!existing) throw new Error('Response not found');

    await db.teamPulseResponse.delete({ where: { id } });
    return { id };
  }
}

export const pulseSurveyResponsesService = new PulseSurveyResponsesService();
