import { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

function db(prisma: PrismaClient): any {
  return prisma;
}

export class BenefitService {
  async listPlans(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).benefitPlan.findMany({ orderBy: { name: 'asc' } });
    return { success: true, message: 'Benefit plans', data: rows };
  }

  async createPlan(
    data: {
      name: string;
      description?: string;
      type: string;
      isActive?: boolean;
      carrier?: string;
      deductible?: number;
      copay?: number;
      coinsurance?: number;
      outOfPocketMax?: number;
      employerContribution?: number;
      employeeCost?: number;
      coverageDetails?: any;
    },
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).benefitPlan.create({
      data: {
        name: data.name,
        description: data.description ?? null,
        type: data.type,
        isActive: data.isActive ?? true,
        carrier: data.carrier ?? null,
        deductible: data.deductible ?? null,
        copay: data.copay ?? null,
        coinsurance: data.coinsurance ?? null,
        outOfPocketMax: data.outOfPocketMax ?? null,
        employerContribution: data.employerContribution ?? null,
        employeeCost: data.employeeCost ?? null,
        coverageDetails: data.coverageDetails ?? null,
      },
    });
    return { success: true, message: 'Plan created', data: row };
  }

  async updatePlan(
    id: string,
    data: Partial<{
      name: string;
      description: string;
      type: string;
      isActive: boolean;
      carrier: string;
      deductible: number;
      copay: number;
      coinsurance: number;
      outOfPocketMax: number;
      employerContribution: number;
      employeeCost: number;
      coverageDetails: any;
    }>,
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).benefitPlan.update({ where: { id }, data });
    return { success: true, message: 'Plan updated', data: row };
  }

  async deletePlan(id: string, prisma: PrismaClient): Promise<ApiResponse<null>> {
    await db(prisma).benefitPlan.delete({ where: { id } });
    return { success: true, message: 'Plan deleted', data: null };
  }

  async listPlansWithEnrollment(userId: string, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const [plans, enrollments] = await Promise.all([
      db(prisma).benefitPlan.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
      db(prisma).benefitEnrollment.findMany({ where: { userId }, include: { plan: true } }),
    ]);
    const enrollmentMap = new Map(enrollments.map((e: any) => [e.planId, e]));
    const result = plans.map((plan: any) => ({
      ...plan,
      enrollment: enrollmentMap.get(plan.id) ?? null,
    }));
    return { success: true, message: 'Plans with enrollment status', data: result };
  }

  async enroll(
    userId: string,
    planId: string,
    status: string,
    coverageLevel: string | undefined,
    contributionAmount: number | undefined,
    startDate: Date | undefined,
    endDate: Date | undefined,
    metadata: any | undefined,
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const plan = await db(prisma).benefitPlan.findUnique({ where: { id: planId } });
    if (!plan || !plan.isActive) return { success: false, message: 'Plan not found or inactive' };

    // Enforce 2026 FSA/HSA contribution limits ($4,400 individual, $8,750 family)
    if ((plan.type === 'HSA' || plan.type === 'FSA') && contributionAmount) {
      const limit = coverageLevel === 'FAMILY' ? 8750 : 4400;
      if (contributionAmount > limit) {
        return {
          success: false,
          message: `${plan.type} contribution amount ($${contributionAmount}) exceeds the 2026 limit of $${limit} for ${coverageLevel?.toLowerCase() || 'individual'} coverage`,
        };
      }
    }

    const existing = await db(prisma).benefitEnrollment.findUnique({ where: { userId_planId: { userId, planId } } });
    const row = existing
      ? await db(prisma).benefitEnrollment.update({
          where: { userId_planId: { userId, planId } },
          data: { status, coverageLevel, contributionAmount, startDate, endDate, metadata },
        })
      : await db(prisma).benefitEnrollment.create({
          data: { userId, planId, status, coverageLevel, contributionAmount, startDate, endDate, metadata },
        });
    return { success: true, message: 'Enrollment updated', data: row };
  }

  async listEnrollments(userId: string | undefined, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const where = userId ? { userId } : {};
    const rows = await db(prisma).benefitEnrollment.findMany({
      where,
      include: {
        plan: true,
        user: { select: { id: true, firstName: true, lastName: true, email: true, department: { select: { name: true } } } },
      },
      orderBy: { enrolledAt: 'desc' },
    });
    return { success: true, message: 'Enrollments', data: rows };
  }

  // ── Open Enrollment Period ──────────────────────────────────────────────

  async getActiveOpenEnrollment(prisma: PrismaClient): Promise<ApiResponse<any>> {
    const row = await db(prisma).openEnrollmentPeriod.findFirst({
      where: { isActive: true },
      orderBy: { endDate: 'asc' },
    });
    return { success: true, message: 'Active open enrollment period', data: row };
  }

  async createOpenEnrollment(
    data: { name: string; startDate: Date; endDate: Date; isActive?: boolean },
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    if (data.isActive) {
      // Deactivate other active periods
      await db(prisma).openEnrollmentPeriod.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });
    }
    const row = await db(prisma).openEnrollmentPeriod.create({
      data: {
        name: data.name,
        startDate: data.startDate,
        endDate: data.endDate,
        isActive: data.isActive ?? true,
      },
    });
    return { success: true, message: 'Open enrollment period created', data: row };
  }

  // ── COBRA continuation records ───────────────────────────────────────────

  async listCobraRecords(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).cobraRecord.findMany({
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, message: 'COBRA continuation records', data: rows };
  }

  async updateCobraRecord(
    id: string,
    data: Partial<{ status: string; premium: number; coverageStart: Date; coverageEnd: Date; noticeSentAt: Date; electedAt: Date }>,
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).cobraRecord.update({
      where: { id },
      data,
    });
    return { success: true, message: 'COBRA record updated', data: row };
  }

  async autoCreateCobraForTerminated(userId: string, prisma: PrismaClient): Promise<void> {
    try {
      const healthEnrollments = await db(prisma).benefitEnrollment.findMany({
        where: { userId, status: 'ACTIVE', plan: { type: 'HEALTH' } },
        include: { plan: true },
      });

      let healthPremium = 500; // default premium
      if (healthEnrollments.length > 0) {
        const cost =
          Number(healthEnrollments[0].plan.employeeCost || 0) +
          Number(healthEnrollments[0].plan.employerContribution || 0);
        if (cost > 0) healthPremium = cost * 1.02; // COBRA standard: 102% of total premium
      }

      await db(prisma).cobraRecord.create({
        data: {
          userId,
          status: 'PENDING',
          premium: healthPremium,
          coverageStart: new Date(),
          coverageEnd: new Date(Date.now() + 18 * 30 * 24 * 60 * 60 * 1000), // 18 months standard
          noticeSentAt: new Date(),
        },
      });
    } catch (e) {
      console.error('Failed to generate COBRA record automatically:', e);
    }
  }

  // ── ACA tax reporting ────────────────────────────────────────────────────

  async listAcaReports(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).acaReport.findMany({
      orderBy: { year: 'desc' },
    });
    return { success: true, message: 'ACA compliance reports', data: rows };
  }

  async generateAcaReport(year: number, prisma: PrismaClient): Promise<ApiResponse<any>> {
    // Check if report already exists for this year
    const existing = await db(prisma).acaReport.findUnique({ where: { year } });
    if (existing) return { success: true, message: 'ACA report loaded', data: existing };

    // Fetch all active employees to determine health coverage stats
    const employees = await db(prisma).user.findMany({
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        benefitEnrollments: {
          where: { plan: { type: 'HEALTH' } },
          include: { plan: true },
        },
      },
    });

    const employeeStatements = employees.map((emp: any) => {
      const healthPlan = emp.benefitEnrollments[0];
      const isEnrolled = healthPlan?.status === 'ACTIVE';
      return {
        employeeId: emp.id,
        employeeName: `${emp.firstName} ${emp.lastName}`,
        employeeEmail: emp.email,
        form1095C: {
          line14_offerOfCoverage: isEnrolled ? '1A' : '1H', // 1A = qualifying offer, 1H = no offer
          line15_employeeRequiredContribution: isEnrolled ? Number(healthPlan.plan.employeeCost || 0) : 0,
          line16_section4980HSafeHarbor: isEnrolled ? '2C' : '2A', // 2C = enrolled, 2A = not employed or not full-time
        },
      };
    });

    const formData = {
      form1094C_authoritativeTransmittal: {
        totalForm1095CAttached: employees.length,
        fullTimeEmployeeCount: employees.length,
        isMemberOfAggregatedALEGroup: false,
      },
      employeeStatements,
    };

    const report = await db(prisma).acaReport.create({
      data: {
        year,
        status: 'GENERATED',
        formData,
      },
    });

    return { success: true, message: 'ACA report generated successfully', data: report };
  }

  // ── Carrier Integrations ─────────────────────────────────────────────────

  async listCarrierIntegrations(prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const rows = await db(prisma).carrierIntegration.findMany({
      include: {
        syncLogs: {
          orderBy: { createdAt: 'desc' },
          take: 5,
        },
      },
      orderBy: { carrierName: 'asc' },
    });
    return { success: true, message: 'Carrier integrations', data: rows };
  }

  async createCarrierIntegration(
    data: { carrierName: string; planType: string; apiKey?: string; syncInterval: string },
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).carrierIntegration.create({
      data: {
        carrierName: data.carrierName,
        planType: data.planType,
        apiKey: data.apiKey ?? null,
        syncInterval: data.syncInterval,
        status: 'ACTIVE',
      },
    });
    return { success: true, message: 'Carrier integration created', data: row };
  }

  async syncCarrier(id: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const integration = await db(prisma).carrierIntegration.findUnique({ where: { id } });
    if (!integration) return { success: false, message: 'Integration not found' };

    // Simulate carrier enrollment sync
    const enrollmentCount = await db(prisma).benefitEnrollment.count({
      where: { plan: { type: integration.planType }, status: 'ACTIVE' },
    });

    const log = await db(prisma).carrierSyncLog.create({
      data: {
        integrationId: id,
        status: 'SUCCESS',
        recordsSynced: enrollmentCount,
        errorMessage: null,
      },
    });

    await db(prisma).carrierIntegration.update({
      where: { id },
      data: {
        lastSyncAt: new Date(),
        status: 'ACTIVE',
      },
    });

    return { success: true, message: 'Carrier sync completed successfully', data: log };
  }

  // ── Cost Analysis Analytics ──────────────────────────────────────────────

  async getCostAnalytics(prisma: PrismaClient): Promise<ApiResponse<any>> {
    const enrollments = await db(prisma).benefitEnrollment.findMany({
      where: { status: 'ACTIVE' },
      include: {
        plan: true,
        user: { select: { department: { select: { name: true } } } },
      },
    });

    let totalEmployeeCost = 0;
    let totalEmployerContribution = 0;
    const costByType: Record<string, number> = {};
    const costByDepartment: Record<string, number> = {};
    const enrollmentCounts: Record<string, number> = {
      HEALTH: 0,
      DENTAL: 0,
      VISION: 0,
      PENSION: 0,
      LIFE_INSURANCE: 0,
      HSA: 0,
      FSA: 0,
      RETIREMENT_401K: 0,
      COBRA: 0,
      OTHER: 0,
    };

    for (const enr of enrollments) {
      const type = enr.plan.type;
      enrollmentCounts[type] = (enrollmentCounts[type] || 0) + 1;

      // Plan costs
      const empCost = Number(enr.plan.employeeCost || 0);
      const emrCost = Number(enr.plan.employerContribution || 0);

      totalEmployeeCost += empCost;
      totalEmployerContribution += emrCost;

      // Group by plan type
      costByType[type] = (costByType[type] || 0) + empCost + emrCost;

      // Group by department
      const deptName = enr.user.department?.name || 'Unassigned';
      costByDepartment[deptName] = (costByDepartment[deptName] || 0) + empCost + emrCost;
    }

    return {
      success: true,
      message: 'Cost analytics data',
      data: {
        summary: {
          totalEnrolled: enrollments.length,
          totalEmployeeCost,
          totalEmployerCost: totalEmployerContribution,
          totalCombinedCost: totalEmployeeCost + totalEmployerContribution,
        },
        costByType,
        costByDepartment,
        enrollmentCounts,
      },
    };
  }
}
