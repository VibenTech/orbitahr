import type { Prisma, PrismaClient } from '@prisma/tenant-client';
import { assertStillEmployed } from '../utils/activeEmployee';
import type { PermissionScope } from '../utils/permissionScope';

/* ────────────────────────────────────────────────────────────────────
   Benefits service — enterprise (workspace-scoped) schema.
   Scope reduction from the legacy model: BenefitPlan/BenefitEnrollment
   only — no carrier/deductible/copay/coverageDetails, no COBRA, ACA
   reporting, open-enrollment periods, or carrier sync (no schema
   support for any of those in this pass).
──────────────────────────────────────────────────────────────────── */

export interface BenefitPlanRow {
  id: string;
  name: string;
  /** Lowercase display type (e.g. "health", "dental", "retirement_401k"). */
  type: string;
  provider: string | null;
  tier: string;
  /** Major currency units (e.g. dollars) — monthly premium. */
  premium: number;
  /** Major currency units (e.g. dollars) — total coverage amount. */
  coverage: number;
  description: string | null;
  isActive: boolean;
  enrolledCount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

type PlanWithCount = Prisma.BenefitPlanGetPayload<{
  include: { _count: { select: { enrollments: true } } };
}>;

function toPlanRow(p: PlanWithCount): BenefitPlanRow {
  return {
    id: p.id,
    name: p.name,
    type: p.type.toLowerCase(),
    provider: p.provider,
    tier: p.tier,
    premium: p.premium / 100,
    coverage: p.coverage / 100,
    description: p.description,
    isActive: p.isActive,
    enrolledCount: p._count.enrollments,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    deletedAt: p.deletedAt?.toISOString() ?? null,
  };
}

export interface CreateBenefitPlanInput {
  name: string;
  type: string;
  provider?: string;
  tier?: string;
  /** Major currency units (e.g. dollars) — converted to cents for storage. */
  premium?: number;
  /** Major currency units (e.g. dollars) — converted to cents for storage. */
  coverage?: number;
  description?: string;
}

const ENROLLMENT_INCLUDE = {
  employee: { select: { id: true, firstName: true, lastName: true, departmentId: true, managerId: true } },
  benefitPlan: { select: { id: true, name: true, type: true, premium: true } },
} satisfies Prisma.BenefitEnrollmentInclude;

type EnrollmentWithRelations = Prisma.BenefitEnrollmentGetPayload<{ include: typeof ENROLLMENT_INCLUDE }>;

export interface BenefitEnrollmentRow {
  id: string;
  employeeId: string;
  employeeName: string;
  departmentId: string | null;
  benefitPlanId: string;
  planName: string;
  planType: string;
  premium: number;
  dependents: number;
  effectiveDate: string;
  endDate: string | null;
  /** Lowercase display status ("pending" | "active" | "cancelled"). */
  status: string;
  createdAt: string;
  updatedAt: string;
}

function toEnrollmentRow(e: EnrollmentWithRelations): BenefitEnrollmentRow {
  return {
    id: e.id,
    employeeId: e.employeeId,
    employeeName: `${e.employee.firstName} ${e.employee.lastName}`.trim(),
    departmentId: e.employee.departmentId,
    benefitPlanId: e.benefitPlanId,
    planName: e.benefitPlan.name,
    planType: e.benefitPlan.type.toLowerCase(),
    premium: e.benefitPlan.premium / 100,
    dependents: e.dependents,
    effectiveDate: e.effectiveDate.toISOString(),
    endDate: e.endDate?.toISOString() ?? null,
    status: e.status.toLowerCase(),
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  };
}

export interface EnrollmentViewer {
  employeeId: string | null;
  departmentId: string | null;
  scope: PermissionScope;
}

function scopeWhere(viewer: EnrollmentViewer): Prisma.BenefitEnrollmentWhereInput {
  if (viewer.scope === 'own') return { employeeId: viewer.employeeId ?? '__none__' };
  if (viewer.scope === 'team') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { managerId: viewer.employeeId ?? '__none__' }] } };
  }
  if (viewer.scope === 'department') {
    return { employee: { OR: [{ id: viewer.employeeId ?? '__none__' }, { departmentId: viewer.departmentId ?? '__none__' }] } };
  }
  return {};
}

export class BenefitService {
  // ── Plans ────────────────────────────────────────────────────────

  /** Enrolment counts cover only the people the viewer may see. */
  async listPlans(viewer: EnrollmentViewer, workspaceId: string, db: PrismaClient): Promise<BenefitPlanRow[]> {
    const rows = await db.benefitPlan.findMany({
      where: { workspaceId, deletedAt: null },
      include: { _count: { select: { enrollments: { where: { status: { not: 'CANCELLED' }, ...scopeWhere(viewer) } } } } },
      orderBy: { name: 'asc' },
    });
    return rows.map(toPlanRow);
  }

  async getPlanById(id: string, workspaceId: string, db: PrismaClient): Promise<BenefitPlanRow | null> {
    const p = await db.benefitPlan.findFirst({
      where: { id, workspaceId, deletedAt: null },
      include: { _count: { select: { enrollments: { where: { status: { not: 'CANCELLED' } } } } } },
    });
    return p ? toPlanRow(p) : null;
  }

  async createPlan(input: CreateBenefitPlanInput, workspaceId: string, db: PrismaClient): Promise<BenefitPlanRow> {
    if (!input.name?.trim()) throw new Error('Plan name is required');
    if (!input.type?.trim()) throw new Error('Plan type is required');
    if (input.premium !== undefined && (isNaN(Number(input.premium)) || Number(input.premium) < 0)) {
      throw new Error('Premium must be a non-negative number');
    }
    if (input.coverage !== undefined && (isNaN(Number(input.coverage)) || Number(input.coverage) < 0)) {
      throw new Error('Coverage must be a non-negative number');
    }

    const plan = await db.benefitPlan.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        type: input.type.trim().toUpperCase(),
        provider: input.provider,
        tier: input.tier ?? 'standard',
        premium: input.premium !== undefined ? Math.round(input.premium * 100) : 0,
        coverage: input.coverage !== undefined ? Math.round(input.coverage * 100) : 0,
        description: input.description,
      },
      include: { _count: { select: { enrollments: true } } },
    });
    return toPlanRow(plan);
  }

  async updatePlan(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<BenefitPlanRow> {
    const existing = await db.benefitPlan.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Benefit plan not found');

    const data: Prisma.BenefitPlanUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (typeof patch.type === 'string' && patch.type.trim()) data.type = patch.type.trim().toUpperCase();
    if (typeof patch.provider === 'string') data.provider = patch.provider;
    if (typeof patch.tier === 'string') data.tier = patch.tier;
    if (patch.premium !== undefined) {
      const p = Number(patch.premium);
      if (isNaN(p) || p < 0) throw new Error('Premium must be a non-negative number');
      data.premium = Math.round(p * 100);
    }
    if (patch.coverage !== undefined) {
      const c = Number(patch.coverage);
      if (isNaN(c) || c < 0) throw new Error('Coverage must be a non-negative number');
      data.coverage = Math.round(c * 100);
    }
    if (typeof patch.description === 'string') data.description = patch.description;
    if (typeof patch.isActive === 'boolean') data.isActive = patch.isActive;
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const plan = await db.benefitPlan.update({ where: { id }, data, include: { _count: { select: { enrollments: true } } } });
    return toPlanRow(plan);
  }

  async softDeletePlan(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.benefitPlan.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Benefit plan not found');
    await db.benefitPlan.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.benefitPlan.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.benefitPlan.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  // ── Enrollments ──────────────────────────────────────────────────

  async listEnrollments(
    viewer: EnrollmentViewer,
    workspaceId: string,
    db: PrismaClient,
    options?: { page?: number; limit?: number },
  ): Promise<BenefitEnrollmentRow[]> {
    const limit = Math.min(Math.max(Number(options?.limit) || 500, 1), 500);
    const page = Math.max(Number(options?.page) || 1, 1);
    const skip = (page - 1) * limit;

    const rows = await db.benefitEnrollment.findMany({
      where: { benefitPlan: { workspaceId, deletedAt: null }, ...scopeWhere(viewer) },
      include: ENROLLMENT_INCLUDE,
      orderBy: { effectiveDate: 'desc' },
      skip,
      take: limit,
    });
    return rows.map(toEnrollmentRow);
  }

  /** Enroll (or update dependents/effective date of an existing enrollment for the same plan+date). */
  async enroll(
    input: { employeeId?: string; benefitPlanId: string; dependents?: number; effectiveDate?: string },
    actingEmployeeId: string,
    workspaceId: string,
    db: PrismaClient,
  ): Promise<BenefitEnrollmentRow> {
    const employeeId = input.employeeId ?? actingEmployeeId;
    if (!employeeId) throw new Error('Employee is required');
    if (!input.benefitPlanId) throw new Error('Benefit plan is required');

    if (input.dependents !== undefined && (isNaN(Number(input.dependents)) || Number(input.dependents) < 0)) {
      throw new Error('Dependents must be a non-negative number');
    }
    if (input.effectiveDate && isNaN(new Date(input.effectiveDate).getTime())) {
      throw new Error('Effective date must be a valid date');
    }

    const plan = await db.benefitPlan.findFirst({ where: { id: input.benefitPlanId, workspaceId, deletedAt: null, isActive: true } });
    if (!plan) throw new Error('Benefit plan not found or inactive');
    await assertStillEmployed(employeeId, workspaceId, db);

    const effectiveDate = input.effectiveDate ? new Date(input.effectiveDate) : new Date();

    // Enrolling again changes the date or dependents; dependents left blank stay as they were.
    const current = await db.benefitEnrollment.findFirst({
      where: { benefitPlanId: input.benefitPlanId, employeeId, status: 'ACTIVE', endDate: null },
      orderBy: { effectiveDate: 'desc' },
      select: { dependents: true },
    });
    const dependents = input.dependents ?? current?.dependents ?? 0;

    // Close any existing active enrollment for this employee in the same plan to prevent duplicate open periods
    await db.benefitEnrollment.updateMany({
      where: {
        benefitPlanId: input.benefitPlanId,
        employeeId,
        status: 'ACTIVE',
        endDate: null,
        NOT: { effectiveDate },
      },
      data: {
        endDate: effectiveDate,
        status: 'CANCELLED',
      },
    });

    const enrollment = await db.benefitEnrollment.upsert({
      where: { benefitPlanId_employeeId_effectiveDate: { benefitPlanId: input.benefitPlanId, employeeId, effectiveDate } },
      update: { dependents, status: 'ACTIVE', endDate: null },
      create: {
        benefitPlanId: input.benefitPlanId,
        employeeId,
        dependents,
        effectiveDate,
        status: 'ACTIVE',
      },
      include: ENROLLMENT_INCLUDE,
    });
    return toEnrollmentRow(enrollment);
  }

  async cancelEnrollment(id: string, workspaceId: string, db: PrismaClient): Promise<BenefitEnrollmentRow> {
    const existing = await db.benefitEnrollment.findFirst({
      where: { id, benefitPlan: { workspaceId } },
      select: { id: true },
    });
    if (!existing) throw new Error('Enrollment not found');
    const updated = await db.benefitEnrollment.update({
      where: { id },
      data: { status: 'CANCELLED', endDate: new Date() },
      include: ENROLLMENT_INCLUDE,
    });
    return toEnrollmentRow(updated);
  }

  // ── Analytics ────────────────────────────────────────────────────

  /** Premium cost of the enrollments this viewer can see, so own/team viewers don't get company totals. */
  async getCostAnalytics(viewer: EnrollmentViewer, workspaceId: string, db: PrismaClient) {
    const enrollments = await db.benefitEnrollment.findMany({
      where: { benefitPlan: { workspaceId, deletedAt: null }, status: 'ACTIVE', ...scopeWhere(viewer) },
      include: {
        benefitPlan: { select: { type: true, premium: true } },
        employee: { select: { departmentId: true, department: { select: { name: true } } } },
      },
    });

    const costByType = new Map<string, number>();
    const costByDepartment = new Map<string, number>();
    let totalCost = 0;

    for (const e of enrollments) {
      const premium = e.benefitPlan.premium / 100;
      totalCost += premium;
      const typeKey = e.benefitPlan.type.toLowerCase();
      costByType.set(typeKey, (costByType.get(typeKey) ?? 0) + premium);
      const deptName = e.employee.department?.name ?? 'Unassigned';
      costByDepartment.set(deptName, (costByDepartment.get(deptName) ?? 0) + premium);
    }

    return {
      totalCost,
      enrollmentCount: enrollments.length,
      costByType: [...costByType.entries()].map(([type, amount]) => ({ type, amount })),
      costByDepartment: [...costByDepartment.entries()].map(([department, amount]) => ({ department, amount })),
    };
  }
}

export const benefitService = new BenefitService();
