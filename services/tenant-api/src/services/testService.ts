import { QuestionType, TestStatus, TestAttemptStatus, TestInvitationStatus } from '@prisma/tenant-client';
import type { PrismaClient } from '@prisma/tenant-client';

export interface CreateTestData {
  title: string;
  description?: string;
  totalTime?: number;
  perQuestionTime?: number;
  passingScore?: number;
  instructions?: string;
  createdById: string;
}

export interface CreateQuestionData {
  question: string;
  type: QuestionType;
  options?: any; // For MCQ: { options: ["A", "B", "C", "D"], correctAnswers: [0, 2] }
  correctAnswer?: string; // For True/False: "true" or "false"
  points?: number;
  order: number;
  timeLimit?: number;
}

export interface TestFilters {
  page: number;
  limit: number;
  status?: string;
}

export class TestService {
  // Test management methods
  async getAllTests(filters: TestFilters, db: PrismaClient) {
    const { page, limit, status } = filters;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (status) {
      where.status = status as TestStatus;
    }

    const [tests, total] = await Promise.all([
      db.test.findMany({
        where,
        skip,
        take: limit,
        include: {
          createdBy: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          questions: {
            select: {
              id: true,
              type: true,
              points: true,
              order: true,
            },
          },
          _count: {
            select: {
              attempts: true,
              invitations: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      db.test.count({ where }),
    ]);

    return {
      tests,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async createTest(data: CreateTestData, db: PrismaClient) {
    const test = await db.test.create({
      data,
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        questions: true,
      },
    });

    return test;
  }

  async getTestById(testId: string, userId: string, userRole: string, db: PrismaClient) {
    const test = await db.test.findUnique({
      where: { id: testId },
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        questions: {
          orderBy: {
            order: 'asc',
          },
        },
        invitations: {
          where: {
            userId,
          },
        },
        attempts: {
          where: {
            userId,
          },
        },
      },
    });

    if (!test) {
      throw new Error('Test not found');
    }

    // If user is not admin and test is not published, check if they're invited
    if (userRole !== 'ADMIN' && test.status !== TestStatus.PUBLISHED) {
      const invitation = test.invitations.find(inv => inv.status === TestInvitationStatus.ACCEPTED);
      if (!invitation) {
        throw new Error('Test not found');
      }
    }

    return test;
  }

  async updateTest(testId: string, updateData: any, userId: string, db: PrismaClient) {
    const test = await db.test.findUnique({
      where: { id: testId },
    });

    if (!test) {
      throw new Error('Test not found');
    }

    if (test.createdById !== userId) {
      throw new Error('Unauthorized');
    }

    const updatedTest = await db.test.update({
      where: { id: testId },
      data: updateData,
      include: {
        createdBy: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        questions: true,
      },
    });

    return updatedTest;
  }

  async deleteTest(testId: string, userId: string, db: PrismaClient) {
    const test = await db.test.findUnique({
      where: { id: testId },
    });

    if (!test) {
      throw new Error('Test not found');
    }

    if (test.createdById !== userId) {
      throw new Error('Unauthorized');
    }

    await db.test.delete({
      where: { id: testId },
    });
  }

  // Question management methods
  async addQuestion(testId: string, questionData: CreateQuestionData, userId: string, db: PrismaClient) {
    const test = await db.test.findUnique({
      where: { id: testId },
    });

    if (!test) {
      throw new Error('Test not found');
    }

    if (test.createdById !== userId) {
      throw new Error('Unauthorized');
    }

    const question = await db.question.create({
      data: {
        ...questionData,
        testId,
      },
    });

    return question;
  }

  async updateQuestion(testId: string, questionId: string, updateData: any, userId: string, db: PrismaClient) {
    const test = await db.test.findUnique({
      where: { id: testId },
    });

    if (!test) {
      throw new Error('Test not found');
    }

    if (test.createdById !== userId) {
      throw new Error('Unauthorized');
    }

    const question = await db.question.findUnique({
      where: { id: questionId },
    });

    if (!question || question.testId !== testId) {
      throw new Error('Question not found');
    }

    const updatedQuestion = await db.question.update({
      where: { id: questionId },
      data: updateData,
    });

    return updatedQuestion;
  }

  async deleteQuestion(testId: string, questionId: string, userId: string, db: PrismaClient) {
    const test = await db.test.findUnique({
      where: { id: testId },
    });

    if (!test) {
      throw new Error('Test not found');
    }

    if (test.createdById !== userId) {
      throw new Error('Unauthorized');
    }

    const question = await db.question.findUnique({
      where: { id: questionId },
    });

    if (!question || question.testId !== testId) {
      throw new Error('Question not found');
    }

    await db.question.delete({
      where: { id: questionId },
    });
  }

  // Test invitation methods
  async inviteUser(testId: string, userId: string, invitedBy: string, message?: string, expiresAt?: Date, db?: PrismaClient) {
    const test = await db!.test.findUnique({
      where: { id: testId },
    });

    if (!test) {
      throw new Error('Test not found');
    }

    const user = await db!.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error('User not found');
    }

    // Check if user is already invited
    const existingInvitation = await db!.testInvitation.findUnique({
      where: {
        testId_userId: {
          testId,
          userId,
        },
      },
    });

    if (existingInvitation) {
      throw new Error('User already invited');
    }

    const invitation = await db!.testInvitation.create({
      data: {
        testId,
        userId,
        invitedBy,
        message,
        expiresAt,
      },
      include: {
        test: {
          select: {
            id: true,
            title: true,
            description: true,
          },
        },
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        inviter: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    });

    return invitation;
  }

  async getUserInvitations(userId: string, db: PrismaClient) {
    const invitations = await db.testInvitation.findMany({
      where: { userId },
      include: {
        test: {
          select: {
            id: true,
            title: true,
            description: true,
            totalTime: true,
            perQuestionTime: true,
            passingScore: true,
            instructions: true,
          },
        },
        inviter: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: {
        invitedAt: 'desc',
      },
    });

    return invitations;
  }

  async acceptInvitation(invitationId: string, userId: string, db: PrismaClient) {
    const invitation = await db.testInvitation.findUnique({
      where: { id: invitationId },
    });

    if (!invitation) {
      throw new Error('Invitation not found');
    }

    if (invitation.userId !== userId) {
      throw new Error('Unauthorized');
    }

    if (invitation.status !== TestInvitationStatus.PENDING) {
      throw new Error('Invitation already processed');
    }

    if (invitation.expiresAt && invitation.expiresAt < new Date()) {
      throw new Error('Invitation expired');
    }

    await db.testInvitation.update({
      where: { id: invitationId },
      data: {
        status: TestInvitationStatus.ACCEPTED,
        acceptedAt: new Date(),
      },
    });
  }

  async declineInvitation(invitationId: string, userId: string, db: PrismaClient) {
    const invitation = await db.testInvitation.findUnique({
      where: { id: invitationId },
    });

    if (!invitation) {
      throw new Error('Invitation not found');
    }

    if (invitation.userId !== userId) {
      throw new Error('Unauthorized');
    }

    if (invitation.status !== TestInvitationStatus.PENDING) {
      throw new Error('Invitation already processed');
    }

    await db.testInvitation.update({
      where: { id: invitationId },
      data: {
        status: TestInvitationStatus.DECLINED,
        declinedAt: new Date(),
      },
    });
  }

  // Test taking methods
  async startTest(testId: string, userId: string, db: PrismaClient) {
    const test = await db.test.findUnique({
      where: { id: testId },
      include: {
        questions: {
          orderBy: {
            order: 'asc',
          },
        },
        invitations: {
          where: {
            userId,
            status: TestInvitationStatus.ACCEPTED,
          },
        },
        attempts: {
          where: {
            userId,
          },
        },
      },
    });

    if (!test) {
      throw new Error('Test not found');
    }

    // Check if user is invited (for non-admin users)
    if (test.status !== TestStatus.PUBLISHED) {
      const invitation = test.invitations.find(inv => inv.status === TestInvitationStatus.ACCEPTED);
      if (!invitation) {
        throw new Error('Not invited to test');
      }
    }

    // Check if user has already attempted the test
    const existingAttempt = test.attempts.find(attempt =>
      attempt.status === TestAttemptStatus.COMPLETED ||
      attempt.status === TestAttemptStatus.IN_PROGRESS
    );

    if (existingAttempt) {
      throw new Error('Test already attempted');
    }

    const attempt = await db.testAttempt.create({
      data: {
        testId,
        userId,
        status: TestAttemptStatus.IN_PROGRESS,
        startedAt: new Date(),
        totalQuestions: test.questions.length,
      },
      include: {
        test: {
          select: {
            id: true,
            title: true,
            description: true,
            totalTime: true,
            perQuestionTime: true,
            instructions: true,
          },
        },
      },
    });

    return attempt;
  }

  async submitAnswer(testId: string, questionId: string, answer: string, timeSpent: number, userId: string, db: PrismaClient) {
    const attempt = await db.testAttempt.findFirst({
      where: {
        testId,
        userId,
        status: TestAttemptStatus.IN_PROGRESS,
      },
    });

    if (!attempt) {
      throw new Error('Test attempt not found');
    }

    const question = await db.question.findUnique({
      where: { id: questionId },
    });

    if (!question || question.testId !== testId) {
      throw new Error('Question not found');
    }

    // Auto-grade the answer for MCQ and True/False questions
    let isCorrect = false;
    let pointsEarned = 0;

    if (question.type === QuestionType.MULTIPLE_CHOICE) {
      const options = question.options as any;
      const correctAnswers = options.correctAnswers || [];
      const userAnswers = answer.split(',').map(a => parseInt(a.trim()));

      // Check if all correct answers are selected and no incorrect ones
      isCorrect = correctAnswers.length === userAnswers.length &&
                  correctAnswers.every((ca: number) => userAnswers.includes(ca));
    } else if (question.type === QuestionType.TRUE_FALSE) {
      isCorrect = answer.toLowerCase() === question.correctAnswer?.toLowerCase();
    }

    if (isCorrect) {
      pointsEarned = question.points;
    }

    // Create or update the answer
    await db.questionAnswer.upsert({
      where: {
        questionId_testAttemptId: {
          questionId,
          testAttemptId: attempt.id,
        },
      },
      update: {
        answer,
        isCorrect,
        pointsEarned,
        timeSpent,
      },
      create: {
        questionId,
        testAttemptId: attempt.id,
        answer,
        isCorrect,
        pointsEarned,
        timeSpent,
      },
    });

    // Update attempt with correct answers count
    const correctAnswersCount = await db.questionAnswer.count({
      where: {
        testAttemptId: attempt.id,
        isCorrect: true,
      },
    });

    await db.testAttempt.update({
      where: { id: attempt.id },
      data: {
        correctAnswers: correctAnswersCount,
      },
    });
  }

  async submitTest(testId: string, userId: string, db: PrismaClient) {
    const attempt = await db.testAttempt.findFirst({
      where: {
        testId,
        userId,
        status: TestAttemptStatus.IN_PROGRESS,
      },
      include: {
        test: {
          select: {
            questions: {
              select: {
                points: true,
              },
            },
          },
        },
        answers: true,
      },
    });

    if (!attempt) {
      throw new Error('Test attempt not found');
    }

    // Calculate final score
    const totalPoints = attempt.test.questions.reduce((sum, q) => sum + q.points, 0);
    const earnedPoints = attempt.answers.reduce((sum, a) => sum + (a.pointsEarned || 0), 0);
    const score = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;

    const timeSpent = attempt.startedAt ?
      Math.floor((new Date().getTime() - attempt.startedAt.getTime()) / 1000) : 0;

    const updatedAttempt = await db.testAttempt.update({
      where: { id: attempt.id },
      data: {
        status: TestAttemptStatus.COMPLETED,
        completedAt: new Date(),
        timeSpent,
        score,
      },
      include: {
        test: {
          select: {
            id: true,
            title: true,
            description: true,
            passingScore: true,
          },
        },
        answers: {
          include: {
            question: {
              select: {
                id: true,
                question: true,
                type: true,
                points: true,
              },
            },
          },
        },
      },
    });

    return updatedAttempt;
  }

  async getUserAttempts(userId: string, pagination: { page: number; limit: number }, db: PrismaClient) {
    const { page, limit } = pagination;
    const skip = (page - 1) * limit;

    const [attempts, total] = await Promise.all([
      db.testAttempt.findMany({
        where: { userId },
        skip,
        take: limit,
        include: {
          test: {
            select: {
              id: true,
              title: true,
              description: true,
              passingScore: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      db.testAttempt.count({ where: { userId } }),
    ]);

    return {
      attempts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  async getAttemptDetails(attemptId: string, userId: string, db: PrismaClient) {
    const attempt = await db.testAttempt.findUnique({
      where: { id: attemptId },
      include: {
        test: {
          select: {
            id: true,
            title: true,
            description: true,
            passingScore: true,
            instructions: true,
          },
        },
        answers: {
          include: {
            question: {
              select: {
                id: true,
                question: true,
                type: true,
                points: true,
                options: true,
                correctAnswer: true,
              },
            },
          },
        },
      },
    });

    if (!attempt) {
      throw new Error('Test attempt not found');
    }

    if (attempt.userId !== userId) {
      throw new Error('Unauthorized');
    }

    return attempt;
  }
}
