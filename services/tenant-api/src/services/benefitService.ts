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
    data: { name: string; description?: string; type: string; isActive?: boolean },
    prisma: PrismaClient,
  ): Promise<ApiResponse<any>> {
    const row = await db(prisma).benefitPlan.create({
      data: { name: data.name, description: data.description ?? null, type: data.type, isActive: data.isActive ?? true },
    });
    return { success: true, message: 'Plan created', data: row };
  }

  async updatePlan(id: string, data: Partial<{ name: string; description: string; type: string; isActive: boolean }>, prisma: PrismaClient): Promise<ApiResponse<any>> {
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

  async enroll(userId: string, planId: string, status: string, prisma: PrismaClient): Promise<ApiResponse<any>> {
    const plan = await db(prisma).benefitPlan.findUnique({ where: { id: planId } });
    if (!plan || !plan.isActive) return { success: false, message: 'Plan not found or inactive' };

    const existing = await db(prisma).benefitEnrollment.findUnique({ where: { userId_planId: { userId, planId } } });
    const row = existing
      ? await db(prisma).benefitEnrollment.update({ where: { userId_planId: { userId, planId } }, data: { status } })
      : await db(prisma).benefitEnrollment.create({ data: { userId, planId, status } });
    return { success: true, message: 'Enrollment updated', data: row };
  }

  async listEnrollments(userId: string | undefined, prisma: PrismaClient): Promise<ApiResponse<any[]>> {
    const where = userId ? { userId } : {};
    const rows = await db(prisma).benefitEnrollment.findMany({
      where,
      include: {
        plan: true,
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
      orderBy: { enrolledAt: 'desc' },
    });
    return { success: true, message: 'Enrollments', data: rows };
  }
}
