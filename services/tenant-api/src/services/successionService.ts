import { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

function db(prisma: PrismaClient): any {
  return prisma;
}

export class SuccessionService {
  // ── Talent Profiles & 9-Box Grid ────────────────────────────────────────

  async getTalentProfile(userId: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    let profile = await db(prisma).talentProfile.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } }
      }
    });

    if (!profile) {
      // Try to determine default performance rating from latest review response
      let defaultPerformance = 'MEDIUM';
      const latestReview = await db(prisma).performanceReviewAssignment.findFirst({
        where: { subjectUserId: userId, status: 'SUBMITTED' },
        include: { response: true },
        orderBy: { updatedAt: 'desc' }
      });

      if (latestReview?.response?.overallRating) {
        const score = latestReview.response.overallRating;
        if (score <= 2) defaultPerformance = 'LOW';
        else if (score >= 4) defaultPerformance = 'HIGH';
      }

      // Create profile with default/inferred values
      profile = await db(prisma).talentProfile.create({
        data: {
          userId,
          performance: defaultPerformance,
          potential: 'MEDIUM',
          riskOfLeaving: 'LOW',
          impactOfLoss: 'LOW',
          notes: 'Auto-initialized profiles.'
        },
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true } }
        }
      });
    }

    return { success: true, message: 'Talent profile retrieved', data: profile };
  }

  async upsertTalentProfile(
    userId: string,
    data: {
      performance: string;
      potential: string;
      riskOfLeaving: string;
      impactOfLoss: string;
      notes?: string;
    },
    prisma: PrismaClient
  ): Promise<ApiResponse<any>> {
    const profile = await db(prisma).talentProfile.upsert({
      where: { userId },
      update: {
        performance: data.performance,
        potential: data.potential,
        riskOfLeaving: data.riskOfLeaving,
        impactOfLoss: data.impactOfLoss,
        notes: data.notes
      },
      create: {
        userId,
        performance: data.performance,
        potential: data.potential,
        riskOfLeaving: data.riskOfLeaving,
        impactOfLoss: data.impactOfLoss,
        notes: data.notes ?? null
      }
    });
    return { success: true, message: 'Talent profile updated successfully', data: profile };
  }

  async listTalentProfiles(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).talentProfile.findMany({
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            department: { select: { name: true } },
            position: { select: { title: true } }
          }
        }
      },
      orderBy: { updatedAt: 'desc' }
    });
    return { success: true, message: 'Talent profiles', data: rows };
  }

  // ── Succession Candidates ────────────────────────────────────────────────

  async listCandidates(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).successionCandidate.findMany({
      include: {
        position: { include: { department: { select: { id: true, name: true } } } },
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            talentProfile: true
          }
        }
      },
      orderBy: { updatedAt: 'desc' }
    });
    return { success: true, message: 'Succession candidates', data: rows };
  }

  async createCandidate(
    data: { positionId: string; userId: string; readiness: string; notes?: string },
    prisma: PrismaClient
  ): Promise<ApiResponse<any>> {
    const existing = await db(prisma).successionCandidate.findUnique({
      where: { positionId_userId: { positionId: data.positionId, userId: data.userId } }
    });

    if (existing) {
      return { success: false, message: 'This employee is already a candidate for this position' };
    }

    const row = await db(prisma).successionCandidate.create({
      data: {
        positionId: data.positionId,
        userId: data.userId,
        readiness: data.readiness,
        notes: data.notes ?? null
      },
      include: {
        position: { include: { department: true } },
        user: { select: { id: true, firstName: true, lastName: true, email: true } }
      }
    });
    return { success: true, message: 'Candidate added successfully', data: row };
  }

  async deleteCandidate(id: string, prisma: PrismaClient): Promise<ApiResponse<null>> {
    await db(prisma).successionCandidate.delete({ where: { id } });
    return { success: true, message: 'Candidate removed successfully', data: null };
  }

  async togglePositionCriticality(positionId: string, isCritical: boolean, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const row = await db(prisma).position.update({
      where: { id: positionId },
      data: { isCritical }
    });
    return { success: true, message: 'Position criticality updated', data: row };
  }

  // ── Development Plans ────────────────────────────────────────────────────

  async listDevelopmentPlans(userId: string | undefined, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).developmentPlan.findMany({
      where: userId ? { userId } : {},
      include: {
        steps: { orderBy: { createdAt: 'asc' } },
        user: { select: { id: true, firstName: true, lastName: true, email: true } }
      },
      orderBy: { updatedAt: 'desc' }
    });
    return { success: true, message: 'Development plans', data: rows };
  }

  async createDevelopmentPlan(
    data: {
      userId: string;
      targetRole: string;
      notes?: string;
      steps: Array<{ title: string; description?: string; targetDate?: string }>;
    },
    prisma: PrismaClient
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).developmentPlan.create({
      data: {
        userId: data.userId,
        targetRole: data.targetRole,
        notes: data.notes ?? null,
        status: 'NOT_STARTED',
        steps: {
          create: data.steps.map((s) => ({
            title: s.title,
            description: s.description ?? null,
            targetDate: s.targetDate ? new Date(s.targetDate) : null,
            status: 'PENDING'
          }))
        }
      },
      include: {
        steps: true,
        user: { select: { id: true, firstName: true, lastName: true, email: true } }
      }
    });
    return { success: true, message: 'Development plan created successfully', data: row };
  }

  async updateDevelopmentStep(
    planId: string,
    stepId: string,
    data: { status: string; completedAt?: string },
    prisma: PrismaClient
  ): Promise<ApiResponse<any>> {
    const step = await db(prisma).developmentStep.update({
      where: { id: stepId },
      data: {
        status: data.status,
        completedAt: data.status === 'COMPLETED' ? new Date() : null
      }
    });

    // Automatically check if all steps are completed to complete the parent plan
    const siblingSteps = await db(prisma).developmentStep.findMany({
      where: { planId }
    });

    const allCompleted = siblingSteps.every((s: any) => s.status === 'COMPLETED');
    const hasAnyInProgress = siblingSteps.some((s: any) => s.status === 'IN_PROGRESS' || s.status === 'COMPLETED');
    const newPlanStatus = allCompleted ? 'COMPLETED' : hasAnyInProgress ? 'IN_PROGRESS' : 'NOT_STARTED';

    await db(prisma).developmentPlan.update({
      where: { id: planId },
      data: { status: newPlanStatus }
    });

    return { success: true, message: 'Development step updated', data: step };
  }

  // ── Internal Mobility ────────────────────────────────────────────────────

  async listMobilityLogs(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).internalMobility.findMany({
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } }
      },
      orderBy: { effectiveDate: 'desc' }
    });
    return { success: true, message: 'Internal mobility tracking logs', data: rows };
  }

  async logMobilityEvent(
    data: {
      userId: string;
      type: string;
      fromPosition?: string;
      toPosition: string;
      fromDept?: string;
      toDept: string;
      effectiveDate: string;
      notes?: string;
    },
    prisma: PrismaClient
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).internalMobility.create({
      data: {
        userId: data.userId,
        type: data.type,
        fromPosition: data.fromPosition ?? null,
        toPosition: data.toPosition,
        fromDept: data.fromDept ?? null,
        toDept: data.toDept,
        effectiveDate: new Date(data.effectiveDate),
        notes: data.notes ?? null
      }
    });
    return { success: true, message: 'Internal mobility event logged', data: row };
  }

  async autoLogMobilityIfChanged(
    userId: string,
    newPositionId: string | undefined | null,
    newDepartmentId: string | undefined | null,
    prisma: PrismaClient
  ): Promise<void> {
    const user = await db(prisma).user.findUnique({
      where: { id: userId },
      include: {
        position: true,
        department: true
      }
    });

    if (!user) return;

    const currentPositionId = user.positionId;
    const currentDepartmentId = user.departmentId;

    const positionChanged = newPositionId !== undefined && newPositionId !== currentPositionId;
    const departmentChanged = newDepartmentId !== undefined && newDepartmentId !== currentDepartmentId;

    if (positionChanged || departmentChanged) {
      let type = 'TRANSFER';
      let notes = 'Department or role transfer.';

      if (positionChanged && currentPositionId) {
        type = 'PROMOTION'; // In our simplified system, we default role changes to PROMOTION log.
        notes = 'Employee promoted/reassigned to a new position.';
      }

      let toPositionTitle = 'N/A';
      if (newPositionId) {
        const pos = await db(prisma).position.findUnique({ where: { id: newPositionId } });
        if (pos) toPositionTitle = pos.title;
      }

      let toDeptName = 'N/A';
      if (newDepartmentId) {
        const dept = await db(prisma).department.findUnique({ where: { id: newDepartmentId } });
        if (dept) toDeptName = dept.name;
      }

      await db(prisma).internalMobility.create({
        data: {
          userId,
          type,
          fromPosition: user.position?.title ?? null,
          toPosition: toPositionTitle,
          fromDept: user.department?.name ?? null,
          toDept: toDeptName,
          effectiveDate: new Date(),
          notes
        }
      });
    }
  }

  // ── Analytics & ROI ──────────────────────────────────────────────────────

  async getSuccessionAnalytics(prisma: PrismaClient): Promise<ApiResponse<any>> {
    // 1. Critical Positions
    const criticalPositions = await db(prisma).position.findMany({
      where: { isCritical: true, isActive: true },
      include: {
        successionCandidates: {
          include: {
            user: { include: { talentProfile: true } }
          }
        }
      }
    });

    const totalCriticalCount = criticalPositions.length;
    let criticalWithReadySuccessor = 0;
    let uncoveredPositionsCount = 0;

    for (const pos of criticalPositions) {
      if (pos.successionCandidates.length === 0) {
        uncoveredPositionsCount++;
      } else {
        const hasReady = pos.successionCandidates.some(
          (c: any) => c.readiness === 'READY_NOW' || c.readiness === 'READY_WITHIN_1_YEAR'
        );
        if (hasReady) {
          criticalWithReadySuccessor++;
        }
      }
    }

    const benchStrengthPercentage = totalCriticalCount > 0
      ? Number(((criticalWithReadySuccessor / totalCriticalCount) * 100).toFixed(1))
      : 0;

    // 2. High Potentials (Stars & High Achievers in 9-box: Potential=HIGH, Performance=HIGH or MEDIUM)
    const highPotentialsCount = await db(prisma).talentProfile.count({
      where: {
        potential: 'HIGH',
        performance: { in: ['HIGH', 'MEDIUM'] }
      }
    });

    // 3. Successors at Risk (Candidates who are READY_NOW / READY_WITHIN_1_YEAR but have High/Medium riskOfLeaving)
    const candidates = await db(prisma).successionCandidate.findMany({
      where: {
        readiness: { in: ['READY_NOW', 'READY_WITHIN_1_YEAR'] }
      },
      include: {
        user: { include: { talentProfile: true } }
      }
    });

    let successorsAtRiskCount = 0;
    for (const c of candidates) {
      const risk = c.user?.talentProfile?.riskOfLeaving;
      if (risk === 'HIGH' || risk === 'MEDIUM') {
        successorsAtRiskCount++;
      }
    }

    // 4. Financial ROI Calculations
    // Replacement cost is estimated as $100k per executive/leadership role.
    // An active plan reduces leadership turnover probability from 15% to 10% (5% savings).
    const candidateEnrollmentsCount = await db(prisma).successionCandidate.count();
    const totalProjectedSavings = candidateEnrollmentsCount * 0.05 * 100000;
    const totalInvestment = candidateEnrollmentsCount * 1200; // Mock investment of $1,200 per candidate
    const netReturn = Math.max(totalProjectedSavings - totalInvestment, 0);
    const roiPercentage = totalInvestment > 0 ? Number(((netReturn / totalInvestment) * 100).toFixed(1)) : 0;

    return {
      success: true,
      message: 'Succession ROI & pipeline analytics',
      data: {
        summary: {
          criticalPositions: totalCriticalCount,
          uncoveredPositions: uncoveredPositionsCount,
          benchStrengthPercent: benchStrengthPercentage,
          highPotentialsCount,
          successorsAtRiskCount
        },
        financials: {
          projectedSavings: totalProjectedSavings,
          investment: totalInvestment,
          netReturn,
          roiPercent: roiPercentage
        }
      }
    };
  }
}

export const successionService = new SuccessionService();
