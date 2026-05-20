import type { PrismaClient } from '@prisma/tenant-client';
import type { ApiResponse } from '../types';

/** Models in schema but missing from checked-in `@prisma/tenant-client` until `prisma generate` succeeds. */
function xdb(db: PrismaClient): any {
  return db;
}

type Subject360AssignmentRow = {
  relationship: string;
  reviewer: { id: string; firstName: string; lastName: string };
  response: {
    submittedAt: Date | null;
    overallRating: number | null;
    strengths: string | null;
    improvements: string | null;
  } | null;
};

export class EmployeeDocumentService {
  async list(
    viewerId: string,
    viewerRole: string,
    queryUserId: string | undefined,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown[]>> {
    let userId = queryUserId ?? viewerId;
    if (userId !== viewerId) {
      if (viewerRole === 'ADMIN' || viewerRole === 'HR') {
        // may list any user's documents
      } else if (viewerRole === 'MANAGER') {
        const target = await xdb(db).user.findUnique({
          where: { id: userId },
          select: { managerId: true },
        });
        if (target?.managerId !== viewerId) {
          return { success: false, message: 'You can only view your own or your team documents' };
        }
      } else {
        return { success: false, message: 'You can only view your own documents' };
      }
    }
    const docs = await xdb(db).employeeDocument.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { uploadedBy: { select: { id: true, firstName: true, lastName: true, email: true } } },
    });
    return { success: true, message: 'Documents', data: docs };
  }

  async create(
    viewerId: string,
    viewerRole: string,
    data: {
      userId: string;
      category: string;
      title: string;
      fileUrl: string;
      objectKey?: string;
      mimeType?: string;
      sizeBytes?: number;
    },
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    if (data.userId !== viewerId && viewerRole !== 'ADMIN' && viewerRole !== 'HR') {
      return { success: false, message: 'Only HR/Admin can upload documents for other users' };
    }
    const doc = await xdb(db).employeeDocument.create({
      data: {
        userId: data.userId,
        category: data.category,
        title: data.title,
        fileUrl: data.fileUrl,
        objectKey: data.objectKey ?? null,
        mimeType: data.mimeType ?? null,
        sizeBytes: data.sizeBytes ?? null,
        uploadedById: viewerId,
      },
    });
    return { success: true, message: 'Document saved', data: doc };
  }

  async delete(viewerId: string, viewerRole: string, id: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const doc = await xdb(db).employeeDocument.findUnique({ where: { id } });
    if (!doc) return { success: false, message: 'Document not found' };
    if (doc.userId !== viewerId && viewerRole !== 'ADMIN' && viewerRole !== 'HR') {
      return { success: false, message: 'Not allowed to delete this document' };
    }
    await xdb(db).employeeDocument.delete({ where: { id } });
    return { success: true, message: 'Document removed', data: null };
  }
}

export class PerformanceReviewService {
  // ── Rating scales ─────────────────────────────────────────────────────────
  async listScales(db: PrismaClient): Promise<ApiResponse<unknown[]>> {
    const rows = await xdb(db).performanceRatingScale.findMany({ orderBy: { name: 'asc' } });
    return { success: true, message: 'Scales', data: rows };
  }

  async createScale(
    data: { name: string; levels: unknown },
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const row = await xdb(db).performanceRatingScale.create({
      data: { name: data.name, levels: data.levels as any },
    });
    return { success: true, message: 'Scale created', data: row };
  }

  // ── Cycles ─────────────────────────────────────────────────────────────────
  async listCycles(db: PrismaClient): Promise<ApiResponse<unknown[]>> {
    const rows = await xdb(db).performanceCycle.findMany({
      orderBy: { startsAt: 'desc' },
      include: { ratingScale: true, _count: { select: { goals: true, assignments: true } } },
    });
    return { success: true, message: 'Cycles', data: rows };
  }

  async createCycle(
    data: {
      name: string;
      description?: string;
      startsAt: Date;
      endsAt: Date;
      status?: string;
      ratingScaleId?: string;
      allowPeerReview?: boolean;
    },
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const row = await xdb(db).performanceCycle.create({
      data: {
        name: data.name,
        description: data.description,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        status: (data.status ?? 'DRAFT') as 'DRAFT' | 'ACTIVE' | 'CLOSED',
        ratingScaleId: data.ratingScaleId,
        allowPeerReview: data.allowPeerReview ?? true,
      },
    });
    return { success: true, message: 'Cycle created', data: row };
  }

  async updateCycle(
    id: string,
    data: Partial<{
      name: string;
      description: string | null;
      startsAt: Date;
      endsAt: Date;
      status: 'DRAFT' | 'ACTIVE' | 'CLOSED';
      ratingScaleId: string | null;
      allowPeerReview: boolean;
    }>,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    try {
      const row = await xdb(db).performanceCycle.update({ where: { id }, data: data as any });
      return { success: true, message: 'Cycle updated', data: row };
    } catch {
      return { success: false, message: 'Cycle not found' };
    }
  }

  // ── Goals ──────────────────────────────────────────────────────────────────
  async listGoals(
    cycleId: string | undefined,
    userId: string | undefined,
    viewerId: string,
    viewerRole: string,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown[]>> {
    const where: Record<string, unknown> = {};
    if (cycleId) where.cycleId = cycleId;
    if (userId) where.userId = userId;
    else if (viewerRole === 'EMPLOYEE' || viewerRole === 'MANAGER') {
      where.userId = viewerId;
    }
    const rows = await xdb(db).performanceGoal.findMany({
      where: where as any,
      orderBy: { createdAt: 'desc' },
      include: { cycle: { select: { id: true, name: true, status: true } }, user: { select: { id: true, firstName: true, lastName: true } } },
    });
    return { success: true, message: 'Goals', data: rows };
  }

  async createGoal(
    data: {
      cycleId?: string;
      userId: string;
      title: string;
      description?: string;
      target?: string;
      dueDate?: Date;
    },
    actorRole: string,
    actorId: string,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    if (data.userId !== actorId && actorRole !== 'ADMIN' && actorRole !== 'HR') {
      return { success: false, message: 'Only HR/Admin can create goals for others' };
    }
    const row = await xdb(db).performanceGoal.create({
      data: {
        ...(data.cycleId ? { cycleId: data.cycleId } : {}),
        userId: data.userId,
        title: data.title,
        description: data.description,
        target: data.target,
        dueDate: data.dueDate,
      },
    });
    return { success: true, message: 'Goal created', data: row };
  }

  async updateGoal(
    id: string,
    data: Partial<{ title: string; description: string | null; target: string | null; status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'; dueDate: Date | null }>,
    actorId: string,
    actorRole: string,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const existing = await xdb(db).performanceGoal.findUnique({ where: { id }, select: { userId: true } });
    if (!existing) {
      return { success: false, message: 'Goal not found' };
    }
    if (existing.userId !== actorId && actorRole !== 'ADMIN' && actorRole !== 'HR') {
      return { success: false, message: 'You can only update your own goals unless you are HR or Admin' };
    }
    try {
      const row = await xdb(db).performanceGoal.update({ where: { id }, data: data as any });
      return { success: true, message: 'Goal updated', data: row };
    } catch {
      return { success: false, message: 'Goal not found' };
    }
  }

  async deleteGoal(id: string, actorId: string, actorRole: string, db: PrismaClient): Promise<ApiResponse<null>> {
    const existing = await xdb(db).performanceGoal.findUnique({ where: { id }, select: { userId: true } });
    if (!existing) return { success: false, message: 'Goal not found' };
    if (existing.userId !== actorId && actorRole !== 'ADMIN' && actorRole !== 'HR') {
      return { success: false, message: 'You can only delete your own goals' };
    }
    await xdb(db).performanceGoal.delete({ where: { id } });
    return { success: true, message: 'Goal deleted', data: null };
  }

  // ── 360 assignments & responses ────────────────────────────────────────────
  async listMyAssignments(reviewerUserId: string, cycleId: string | undefined, db: PrismaClient): Promise<ApiResponse<unknown[]>> {
    const rows = await xdb(db).performanceReviewAssignment.findMany({
      where: { reviewerUserId, ...(cycleId ? { cycleId } : {}) },
      orderBy: { createdAt: 'desc' },
      include: {
        subject: { select: { id: true, firstName: true, lastName: true, email: true } },
        cycle: { select: { id: true, name: true } },
        response: true,
      },
    });
    return { success: true, message: 'Assignments', data: rows };
  }

  async createAssignment(
    data: {
      cycleId: string;
      subjectUserId: string;
      reviewerUserId: string;
      relationship: 'SELF' | 'MANAGER' | 'PEER' | 'DIRECT_REPORT';
    },
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    try {
      const row = await xdb(db).performanceReviewAssignment.create({ data });
      return { success: true, message: 'Assignment created', data: row };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed';
      return { success: false, message: msg.includes('Unique') ? 'Assignment already exists' : 'Failed to create assignment' };
    }
  }

  /** Manager + self review rows for a subject (peers added manually). */
  async seedDefaultAssignments(cycleId: string, subjectUserId: string, db: PrismaClient): Promise<ApiResponse<{ created: number }>> {
    const subject = await db.user.findUnique({ where: { id: subjectUserId }, select: { id: true, managerId: true } });
    if (!subject) return { success: false, message: 'Subject not found' };

    const pairs: Array<{ reviewerUserId: string; relationship: 'SELF' | 'MANAGER' | 'PEER' | 'DIRECT_REPORT' }> = [
      { reviewerUserId: subjectUserId, relationship: 'SELF' },
    ];
    if (subject.managerId) {
      pairs.push({ reviewerUserId: subject.managerId, relationship: 'MANAGER' });
    }

    let created = 0;
    for (const p of pairs) {
      try {
        await xdb(db).performanceReviewAssignment.create({
          data: { cycleId, subjectUserId, reviewerUserId: p.reviewerUserId, relationship: p.relationship },
        });
        created++;
      } catch {
        /* duplicate */
      }
    }
    return { success: true, message: 'Assignments seeded', data: { created } };
  }

  /** HR: full assignment matrix for a cycle. */
  async listCycleAssignments(cycleId: string, db: PrismaClient): Promise<ApiResponse<unknown[]>> {
    const rows = await xdb(db).performanceReviewAssignment.findMany({
      where: { cycleId },
      orderBy: [{ subjectUserId: 'asc' }, { relationship: 'asc' }],
      include: {
        subject: { select: { id: true, firstName: true, lastName: true, email: true } },
        reviewer: { select: { id: true, firstName: true, lastName: true, email: true } },
        response: { select: { overallRating: true, submittedAt: true, strengths: true, improvements: true } },
      },
    });
    return { success: true, message: 'Assignments', data: rows };
  }

  /**
   * Aggregated 360 view: HR sees full matrix; subject & their manager see rollup
   * (peer scores averaged, no peer free-text to protect anonymity).
   */
  async getSubject360Summary(
    cycleId: string,
    subjectUserId: string,
    viewerId: string,
    viewerRole: string,
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const subject = await db.user.findUnique({
      where: { id: subjectUserId },
      select: { id: true, firstName: true, lastName: true, managerId: true },
    });
    if (!subject) return { success: false, message: 'Subject not found' };

    const isHr = viewerRole === 'ADMIN' || viewerRole === 'HR';
    const isSelf = viewerId === subjectUserId;
    const isManager = subject.managerId === viewerId;

    if (!isHr && !isSelf && !isManager) {
      return { success: false, message: 'Not allowed to view this summary' };
    }

    const rows = (await xdb(db).performanceReviewAssignment.findMany({
      where: { cycleId, subjectUserId },
      include: {
        reviewer: { select: { id: true, firstName: true, lastName: true } },
        response: true,
      },
    })) as Subject360AssignmentRow[];

    if (isHr) {
      return {
        success: true,
        message: 'Full matrix',
        data: { view: 'hr', subject, assignments: rows },
      };
    }

    const rels = ['SELF', 'MANAGER', 'PEER', 'DIRECT_REPORT'] as const;
    const byRelationship: Record<
      string,
      {
        total: number;
        submitted: number;
        avgRating: number | null;
        strengths?: string | null;
        improvements?: string | null;
      }
    > = {};

    for (const rel of rels) {
      const subset = rows.filter((r) => r.relationship === rel);
      const submittedRows = subset.filter((r) => r.response?.submittedAt);
      const ratings = submittedRows
        .map((r) => r.response?.overallRating)
        .filter((n): n is number => n != null);
      const avgRating = ratings.length
        ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
        : null;

      let strengths: string | null | undefined;
      let improvements: string | null | undefined;

      if (rel === 'PEER') {
        strengths = undefined;
        improvements = undefined;
      } else if (rel === 'SELF' && isSelf) {
        const r0 = submittedRows.find((r) => r.reviewer.id === subjectUserId);
        strengths = r0?.response?.strengths ?? null;
        improvements = r0?.response?.improvements ?? null;
      } else if (rel === 'MANAGER' && (isSelf || isManager)) {
        const r0 = submittedRows[0];
        strengths = r0?.response?.strengths ?? null;
        improvements = r0?.response?.improvements ?? null;
      } else if (rel === 'DIRECT_REPORT' && (isSelf || isManager)) {
        const r0 = submittedRows[0];
        strengths = r0?.response?.strengths ?? null;
        improvements = r0?.response?.improvements ?? null;
      }

      byRelationship[rel] = {
        total: subset.length,
        submitted: submittedRows.length,
        avgRating,
        strengths,
        improvements,
      };
    }

    return {
      success: true,
      message: 'Summary',
      data: { view: 'rollup', subject, byRelationship },
    };
  }

  async submitResponse(
    assignmentId: string,
    reviewerUserId: string,
    body: {
      criterionScores?: unknown;
      overallRating?: number;
      strengths?: string;
      improvements?: string;
    },
    db: PrismaClient,
  ): Promise<ApiResponse<unknown>> {
    const a = await xdb(db).performanceReviewAssignment.findUnique({ where: { id: assignmentId } });
    if (!a) return { success: false, message: 'Assignment not found' };
    if (a.reviewerUserId !== reviewerUserId) return { success: false, message: 'Not your assignment' };

    const row = await xdb(db).performanceReviewResponse.upsert({
      where: { assignmentId },
      create: {
        assignmentId,
        criterionScores: body.criterionScores as any,
        overallRating: body.overallRating,
        strengths: body.strengths,
        improvements: body.improvements,
        submittedAt: new Date(),
      },
      update: {
        criterionScores: body.criterionScores as any,
        overallRating: body.overallRating,
        strengths: body.strengths,
        improvements: body.improvements,
        submittedAt: new Date(),
      },
    });

    await xdb(db).performanceReviewAssignment.update({
      where: { id: assignmentId },
      data: { status: 'SUBMITTED' },
    });

    return { success: true, message: 'Review submitted', data: row };
  }
}
