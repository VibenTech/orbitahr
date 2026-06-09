import { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

function db(prisma: PrismaClient): any {
  return prisma;
}

export class WellnessService {
  // ── Wellness Programs ───────────────────────────────────────────────────

  async listPrograms(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).wellnessProgram.findMany({
      include: {
        challenges: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, message: 'Wellness programs', data: rows };
  }

  async createProgram(
    data: {
      title: string;
      description?: string;
      category: string;
      startDate?: Date;
      endDate?: Date;
      resources?: any;
    },
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).wellnessProgram.create({
      data: {
        title: data.title,
        description: data.description ?? null,
        category: data.category,
        startDate: data.startDate ?? null,
        endDate: data.endDate ?? null,
        isActive: true,
        resources: data.resources ?? null,
      },
    });
    return { success: true, message: 'Wellness program created', data: row };
  }

  async updateProgram(
    id: string,
    data: Partial<{
      title: string;
      description: string;
      category: string;
      startDate: Date;
      endDate: Date;
      isActive: boolean;
      resources: any;
    }>,
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).wellnessProgram.update({
      where: { id },
      data,
    });
    return { success: true, message: 'Wellness program updated', data: row };
  }

  async deleteProgram(id: string, prisma: PrismaClient): Promise<ApiResponse<null>> {
    await db(prisma).wellnessProgram.delete({ where: { id } });
    return { success: true, message: 'Wellness program deleted', data: null };
  }

  // ── Wellness Challenges ──────────────────────────────────────────────────

  async listChallenges(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).wellnessChallenge.findMany({
      include: {
        program: { select: { title: true, category: true } },
        _count: { select: { participants: true } },
      },
      orderBy: { endDate: 'asc' },
    });
    return { success: true, message: 'Wellness challenges', data: rows };
  }

  async listChallengesWithUserStatus(userId: string, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const [challenges, enrollments] = await Promise.all([
      db(prisma).wellnessChallenge.findMany({
        where: { isActive: true },
        include: {
          program: { select: { title: true, category: true } },
          _count: { select: { participants: true } },
        },
        orderBy: { endDate: 'asc' },
      }),
      db(prisma).challengeParticipant.findMany({
        where: { userId },
      }),
    ]);

    const enrollmentMap = new Map(enrollments.map((e: any) => [e.challengeId, e]));
    const result = challenges.map((challenge: any) => ({
      ...challenge,
      enrollment: enrollmentMap.get(challenge.id) ?? null,
    }));

    return { success: true, message: 'Challenges with enrollment status', data: result };
  }

  async createChallenge(
    data: {
      programId: string;
      title: string;
      description?: string;
      type: string;
      targetValue: number;
      unit: string;
      startDate: Date;
      endDate: Date;
      rewardPoints?: number;
    },
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).wellnessChallenge.create({
      data: {
        programId: data.programId,
        title: data.title,
        description: data.description ?? null,
        type: data.type,
        targetValue: data.targetValue,
        unit: data.unit,
        startDate: data.startDate,
        endDate: data.endDate,
        rewardPoints: data.rewardPoints ?? 100,
        isActive: true,
      },
    });
    return { success: true, message: 'Challenge created', data: row };
  }

  async joinChallenge(challengeId: string, userId: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const challenge = await db(prisma).wellnessChallenge.findUnique({ where: { id: challengeId } });
    if (!challenge || !challenge.isActive) return { success: false, message: 'Challenge not found or inactive' };

    const row = await db(prisma).challengeParticipant.upsert({
      where: { challengeId_userId: { challengeId, userId } },
      update: { status: 'JOINED' },
      create: { challengeId, userId, progress: 0, status: 'JOINED' },
    });
    return { success: true, message: 'Joined challenge successfully', data: row };
  }

  async logChallengeProgress(
    challengeId: string,
    userId: string,
    progressValue: number,
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const participant = await db(prisma).challengeParticipant.findUnique({
      where: { challengeId_userId: { challengeId, userId } },
      include: { challenge: true },
    });
    if (!participant) return { success: false, message: 'Participant enrollment not found' };

    const newProgress = participant.progress + progressValue;
    const completed = newProgress >= participant.challenge.targetValue;
    const status = completed ? 'COMPLETED' : 'JOINED';

    const row = await db(prisma).challengeParticipant.update({
      where: { challengeId_userId: { challengeId, userId } },
      data: {
        progress: newProgress,
        status,
      },
    });
    return { success: true, message: completed ? 'Challenge completed!' : 'Progress updated', data: row };
  }

  async getChallengeLeaderboard(challengeId: string, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).challengeParticipant.findMany({
      where: { challengeId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
      orderBy: { progress: 'desc' },
    });
    return { success: true, message: 'Challenge leaderboard', data: rows };
  }

  // ── Personal Goals ───────────────────────────────────────────────────────

  async listGoals(userId: string, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).wellnessGoal.findMany({
      where: { userId },
      orderBy: { endDate: 'asc' },
    });
    return { success: true, message: 'Personal wellness goals', data: rows };
  }

  async createGoal(
    data: {
      userId: string;
      title: string;
      type: string;
      targetValue: number;
      unit: string;
      startDate: Date;
      endDate: Date;
    },
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).wellnessGoal.create({
      data: {
        userId: data.userId,
        title: data.title,
        type: data.type,
        targetValue: data.targetValue,
        currentValue: 0.0,
        unit: data.unit,
        startDate: data.startDate,
        endDate: data.endDate,
        status: 'IN_PROGRESS',
      },
    });
    return { success: true, message: 'Goal created', data: row };
  }

  async updateGoalProgress(id: string, currentValue: number, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const goal = await db(prisma).wellnessGoal.findUnique({ where: { id } });
    if (!goal) return { success: false, message: 'Goal not found' };

    const status = currentValue >= goal.targetValue ? 'ACHIEVED' : 'IN_PROGRESS';
    const row = await db(prisma).wellnessGoal.update({
      where: { id },
      data: {
        currentValue,
        status,
      },
    });
    return { success: true, message: 'Goal progress updated', data: row };
  }

  // ── Wellness Surveys ────────────────────────────────────────────────────

  async listSurveys(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).wellnessSurvey.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, message: 'Wellness surveys', data: rows };
  }

  async listSurveysWithUserStatus(userId: string, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const [surveys, responses] = await Promise.all([
      db(prisma).wellnessSurvey.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
      }),
      db(prisma).wellnessSurveyResponse.findMany({
        where: { userId },
      }),
    ]);

    const responseMap = new Map(responses.map((r: any) => [r.surveyId, r]));
    const result = surveys.map((survey: any) => ({
      ...survey,
      responded: responseMap.has(survey.id),
      response: responseMap.get(survey.id) ?? null,
    }));

    return { success: true, message: 'Surveys with submission status', data: result };
  }

  async createSurvey(
    data: {
      title: string;
      description?: string;
      questions: any;
      isAnonymous?: boolean;
      closesAt?: Date;
    },
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).wellnessSurvey.create({
      data: {
        title: data.title,
        description: data.description ?? null,
        questions: data.questions,
        isAnonymous: data.isAnonymous ?? true,
        closesAt: data.closesAt ?? null,
        isActive: true,
      },
    });
    return { success: true, message: 'Wellness survey created', data: row };
  }

  async submitSurveyResponse(
    surveyId: string,
    userId: string,
    answers: any,
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const survey = await db(prisma).wellnessSurvey.findUnique({ where: { id: surveyId } });
    if (!survey || !survey.isActive) return { success: false, message: 'Survey not found or inactive' };

    const row = await db(prisma).wellnessSurveyResponse.create({
      data: {
        surveyId,
        userId,
        answers,
      },
    });
    return { success: true, message: 'Response submitted successfully', data: row };
  }

  async getSurveyAnalytics(surveyId: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const [survey, responses] = await Promise.all([
      db(prisma).wellnessSurvey.findUnique({ where: { id: surveyId } }),
      db(prisma).wellnessSurveyResponse.findMany({
        where: { surveyId },
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      }),
    ]);

    if (!survey) return { success: false, message: 'Survey not found' };

    // Group answers by question ID
    const questions = survey.questions as any[];
    const analytics: Record<string, any> = {};

    for (const q of questions) {
      analytics[q.id] = {
        question: q.question,
        type: q.type,
        responsesCount: responses.length,
        answers: [],
      };
    }

    for (const resp of responses) {
      const answersMap = resp.answers as Record<string, any>;
      const employeeName = survey.isAnonymous ? 'Anonymous' : `${resp.user.firstName} ${resp.user.lastName}`;

      for (const qId of Object.keys(answersMap)) {
        if (analytics[qId]) {
          analytics[qId].answers.push({
            employee: employeeName,
            value: answersMap[qId],
          });
        }
      }
    }

    return {
      success: true,
      message: 'Survey analytics data',
      data: {
        survey,
        analytics,
      },
    };
  }

  // ── Wellness ROI Analysis ──────────────────────────────────────────────

  async getWellnessRoi(prisma: PrismaClient): Promise<ApiResponse<any>> {
    const [participantsCount, completedChallenges, achievedGoals] = await Promise.all([
      db(prisma).challengeParticipant.count(),
      db(prisma).challengeParticipant.count({ where: { status: 'COMPLETED' } }),
      db(prisma).wellnessGoal.count({ where: { status: 'ACHIEVED' } }), // wait, status: 'ACHIEVED'
    ]);

    // Standard Wellness ROI Metrics model:
    // - Every active wellness participant saves an estimated $150 in healthcare premium costs.
    // - Every completed wellness challenge reduces absenteeism by approximately 0.25 days.
    // - Estimated cost of absent day: $250.
    const activeParticipants = await db(prisma).challengeParticipant.groupBy({
      by: ['userId'],
    });
    const uniqueActiveCount = activeParticipants.length;

    const estimatedHealthcareSavings = uniqueActiveCount * 150;
    const absenteeismDaysSaved = completedChallenges * 0.25 + achievedGoals * 0.1;
    const estimatedAbsenteeismSavings = absenteeismDaysSaved * 250;
    const totalSavings = estimatedHealthcareSavings + estimatedAbsenteeismSavings;

    // Wellness investment: programs cost approx $50 per unique user enrolled
    const estimatedInvestment = uniqueActiveCount * 50;
    const netReturn = totalSavings - estimatedInvestment;
    const roiRatio = estimatedInvestment > 0 ? (netReturn / estimatedInvestment) * 100 : 0;

    return {
      success: true,
      message: 'Wellness ROI metrics',
      data: {
        summary: {
          activeUsers: uniqueActiveCount,
          completedChallenges,
          goalsAchieved: achievedGoals,
          daysSaved: Number(absenteeismDaysSaved.toFixed(1)),
        },
        savings: {
          healthcareCost: estimatedHealthcareSavings,
          absenteeismCost: estimatedAbsenteeismSavings,
          total: totalSavings,
        },
        financials: {
          investment: estimatedInvestment,
          netReturn: Math.max(netReturn, 0),
          roiPercent: Number(roiRatio.toFixed(1)),
        },
      },
    };
  }
}

export const wellnessService = new WellnessService();

