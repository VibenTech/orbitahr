import type { PrismaClient } from '@prisma/tenant-client';

export const EXPENSE_MANAGER_ROLES = ['ADMIN', 'HR', 'MANAGER'] as const;

const PAGE_SIZE = 20;

export function isExpenseManagerRole(role: string): boolean {
  return (EXPENSE_MANAGER_ROLES as readonly string[]).includes(role);
}

export class ExpenseService {
  async listClaims(
    db: PrismaClient,
    params: { userId: string; role: string; page: number; status?: string },
  ) {
    const isManager = isExpenseManagerRole(params.role);
    const page = Math.max(1, params.page);
    const limit = PAGE_SIZE;
    const skip = (page - 1) * limit;
    const where: Record<string, unknown> = {};
    if (!isManager) where.userId = params.userId;
    if (params.status) where.status = params.status;

    const [claims, total] = await Promise.all([
      db.expenseClaim.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, firstName: true, lastName: true } }, items: true },
      }),
      db.expenseClaim.count({ where }),
    ]);

    return {
      claims,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  getClaimById(db: PrismaClient, claimId: string) {
    return db.expenseClaim.findUnique({
      where: { id: claimId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true } },
        items: true,
        reviewer: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  canUserViewClaim(claim: { userId: string }, viewerId: string, viewerRole: string): boolean {
    if (isExpenseManagerRole(viewerRole)) return true;
    return claim.userId === viewerId;
  }

  createDraftClaim(db: PrismaClient, userId: string, title: string, description?: string | null) {
    return db.expenseClaim.create({
      data: { userId, title, description: description ?? null },
      include: { items: true },
    });
  }

  private async recalculateClaimTotal(db: PrismaClient, claimId: string) {
    const items = await db.expenseItem.findMany({ where: { claimId } });
    const total = items.reduce((s, i) => s + Number(i.amount), 0);
    await db.expenseClaim.update({ where: { id: claimId }, data: { totalAmount: total } });
  }

  async addItemToDraft(
    db: PrismaClient,
    params: {
      claimId: string;
      ownerUserId: string;
      description: string;
      amount: number;
      category: string;
      date: Date;
      receiptUrl?: string | null;
      receiptKey?: string | null;
    },
  ): Promise<{ item: unknown } | { error: 'forbidden' | 'not_draft' }> {
    const claim = await db.expenseClaim.findUnique({ where: { id: params.claimId } });
    if (!claim || claim.userId !== params.ownerUserId) return { error: 'forbidden' };
    if (claim.status !== 'DRAFT') return { error: 'not_draft' };

    const item = await db.expenseItem.create({
      data: {
        claimId: params.claimId,
        description: params.description,
        amount: params.amount,
        category: params.category,
        date: params.date,
        receiptUrl: params.receiptUrl,
        receiptKey: params.receiptKey,
      },
    });
    await this.recalculateClaimTotal(db, params.claimId);
    return { item };
  }

  async removeItemFromDraft(
    db: PrismaClient,
    claimId: string,
    itemId: string,
    ownerUserId: string,
  ): Promise<{ ok: true } | { error: 'forbidden' }> {
    const claim = await db.expenseClaim.findUnique({ where: { id: claimId } });
    if (!claim || claim.userId !== ownerUserId || claim.status !== 'DRAFT') return { error: 'forbidden' };
    await db.expenseItem.delete({ where: { id: itemId, claimId } });
    await this.recalculateClaimTotal(db, claimId);
    return { ok: true };
  }

  async submitClaim(
    db: PrismaClient,
    claimId: string,
    ownerUserId: string,
  ): Promise<
    | { claim: unknown }
    | { error: 'forbidden' | 'already_submitted' | 'no_items' }
  > {
    const claim = await db.expenseClaim.findUnique({ where: { id: claimId }, include: { items: true } });
    if (!claim || claim.userId !== ownerUserId) return { error: 'forbidden' };
    if (claim.status !== 'DRAFT') return { error: 'already_submitted' };
    if (claim.items.length === 0) return { error: 'no_items' };
    const updated = await db.expenseClaim.update({
      where: { id: claimId },
      data: { status: 'SUBMITTED', submittedAt: new Date() },
    });
    return { claim: updated };
  }

  approveClaim(db: PrismaClient, claimId: string, reviewerId: string, notes: string | null) {
    return db.expenseClaim.update({
      where: { id: claimId },
      data: {
        status: 'APPROVED',
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        reviewNotes: notes,
      },
    });
  }

  rejectClaim(db: PrismaClient, claimId: string, reviewerId: string, notes: string | null) {
    return db.expenseClaim.update({
      where: { id: claimId },
      data: {
        status: 'REJECTED',
        reviewedById: reviewerId,
        reviewedAt: new Date(),
        reviewNotes: notes,
      },
    });
  }

  markPaid(db: PrismaClient, claimId: string) {
    return db.expenseClaim.update({
      where: { id: claimId },
      data: { status: 'PAID', paidAt: new Date() },
    });
  }

  async deleteDraftClaim(
    db: PrismaClient,
    claimId: string,
    ownerUserId: string,
  ): Promise<{ ok: true } | { error: 'forbidden' }> {
    const claim = await db.expenseClaim.findUnique({ where: { id: claimId } });
    if (!claim || claim.userId !== ownerUserId || claim.status !== 'DRAFT') return { error: 'forbidden' };
    await db.expenseClaim.delete({ where: { id: claimId } });
    return { ok: true };
  }
}

export const expenseService = new ExpenseService();
