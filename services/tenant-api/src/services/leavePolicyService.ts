import type { Prisma, PrismaClient, AccrualBasis, EmploymentType } from '@prisma/tenant-client';

/* ────────────────────────────────────────────────────────────────────
   LeavePolicy service — the rule card behind each leave type: accrual,
   carryover, waiting period, documentation and concurrency limits.
   A policy is scoped to (leaveTypeId, workspaceId) where workspaceId
   null means "tenant-wide default"; a workspace-specific row overrides
   it. Only one ACTIVE policy may exist per (leaveTypeId, workspaceId)
   scope (DB-enforced partial unique index) — creating/activating a new
   one automatically supersedes the previous active policy for that
   same scope, preserving it as history.
──────────────────────────────────────────────────────────────────── */

const POLICY_INCLUDE = {
  leaveType: { select: { id: true, name: true, code: true, color: true, isPaid: true } },
} satisfies Prisma.LeavePolicyInclude;

type LeavePolicyWithRelations = Prisma.LeavePolicyGetPayload<{ include: typeof POLICY_INCLUDE }>;

export interface LeavePolicyRow {
  id: string;
  workspaceId: string | null;
  scope: 'tenant' | 'workspace';
  leaveTypeId: string;
  leaveTypeName: string;
  leaveTypeCode: string;
  leaveTypeColor: string;
  name: string;
  description: string | null;
  accrualBasis: AccrualBasis;
  accrualRate: number | null;
  maxBalance: number | null;
  carryOverLimit: number | null;
  carryOverExpiryMonths: number | null;
  paidPercent: number;
  waitingPeriodMonths: number;
  requiresApproval: boolean;
  advanceNoticeDays: number | null;
  documentRequiredAfterDays: number | null;
  maxDaysPerRequest: number | null;
  maxConcurrentOnLeave: number | null;
  appliesToAll: boolean;
  employmentTypes: EmploymentType[];
  minTenureMonths: number;
  departmentIds: string[];
  isActive: boolean;
  effectiveFrom: string;
  effectiveTo: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(p: LeavePolicyWithRelations): LeavePolicyRow {
  return {
    id: p.id,
    workspaceId: p.workspaceId,
    scope: p.workspaceId ? 'workspace' : 'tenant',
    leaveTypeId: p.leaveTypeId,
    leaveTypeName: p.leaveType.name,
    leaveTypeCode: p.leaveType.code,
    leaveTypeColor: p.leaveType.color,
    name: p.name,
    description: p.description,
    accrualBasis: p.accrualBasis,
    accrualRate: p.accrualRate ? Number(p.accrualRate) : null,
    maxBalance: p.maxBalance ? Number(p.maxBalance) : null,
    carryOverLimit: p.carryOverLimit ? Number(p.carryOverLimit) : null,
    carryOverExpiryMonths: p.carryOverExpiryMonths,
    paidPercent: Number(p.paidPercent),
    waitingPeriodMonths: p.waitingPeriodMonths,
    requiresApproval: p.requiresApproval,
    advanceNoticeDays: p.advanceNoticeDays,
    documentRequiredAfterDays: p.documentRequiredAfterDays,
    maxDaysPerRequest: p.maxDaysPerRequest ? Number(p.maxDaysPerRequest) : null,
    maxConcurrentOnLeave: p.maxConcurrentOnLeave,
    appliesToAll: p.appliesToAll,
    employmentTypes: p.employmentTypes,
    minTenureMonths: p.minTenureMonths,
    departmentIds: p.departmentIds,
    isActive: p.isActive,
    effectiveFrom: p.effectiveFrom.toISOString(),
    effectiveTo: p.effectiveTo?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    deletedAt: p.deletedAt?.toISOString() ?? null,
  };
}

const VALID_ACCRUAL_BASIS = ['MONTHLY', 'UPFRONT', 'ON_REQUEST', 'PER_EVENT'];
const VALID_EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN'];

export interface CreateLeavePolicyInput {
  leaveTypeId: string;
  name: string;
  description?: string | null;
  /** "tenant" = applies tenant-wide (workspaceId null); "workspace" = scoped to the caller's workspace. */
  scope?: 'tenant' | 'workspace';
  accrualBasis?: string;
  accrualRate?: number | null;
  maxBalance?: number | null;
  carryOverLimit?: number | null;
  carryOverExpiryMonths?: number | null;
  paidPercent?: number;
  waitingPeriodMonths?: number;
  requiresApproval?: boolean;
  advanceNoticeDays?: number | null;
  documentRequiredAfterDays?: number | null;
  maxDaysPerRequest?: number | null;
  maxConcurrentOnLeave?: number | null;
  appliesToAll?: boolean;
  employmentTypes?: string[];
  minTenureMonths?: number;
  departmentIds?: string[];
  isActive?: boolean;
  effectiveFrom?: string;
  effectiveTo?: string | null;
}

function normalizeEmploymentTypes(input: unknown): EmploymentType[] {
  if (!Array.isArray(input)) return [];
  return input.filter((v): v is EmploymentType => typeof v === 'string' && VALID_EMPLOYMENT_TYPES.includes(v));
}

/** Empty-string form fields must become null, not be forwarded to Prisma Decimal/Int columns as `""`. */
function numOrNull(v: unknown): number | null {
  return v === null || v === undefined || v === '' ? null : Number(v);
}

function numOrDefault(v: unknown, fallback: number): number {
  return v === null || v === undefined || v === '' ? fallback : Number(v);
}

const NUMBER_RULES: Record<string, string> = {
  accrualRate: 'Accrual rate',
  maxBalance: 'Max balance',
  carryOverLimit: 'Carryover limit',
  carryOverExpiryMonths: 'Carryover expiry',
  paidPercent: 'Paid percent',
  waitingPeriodMonths: 'Waiting period',
  advanceNoticeDays: 'Advance notice',
  documentRequiredAfterDays: "Doctor's note days",
  maxDaysPerRequest: 'Max days per request',
  maxConcurrentOnLeave: 'Max employees on leave',
  minTenureMonths: 'Minimum tenure',
};

function assertPolicyRules(input: object): void {
  const i = input as Record<string, unknown>;
  for (const [field, label] of Object.entries(NUMBER_RULES)) {
    const n = numOrNull(i[field]);
    if (n === null) continue;
    if (!Number.isFinite(n) || n < 0) throw new Error(`${label} must be zero or more`);
    if (field === 'paidPercent' && n > 100) throw new Error('Paid percent must be 100 or less');
  }
  if ('name' in i && !String(i.name ?? '').trim()) throw new Error('Policy name is required');
}

export class LeavePolicyService {
  async list(workspaceId: string, db: PrismaClient, filters: { leaveTypeId?: string; includeInactive?: boolean } = {}): Promise<LeavePolicyRow[]> {
    const rows = await db.leavePolicy.findMany({
      where: {
        deletedAt: null,
        OR: [{ workspaceId }, { workspaceId: null }],
        ...(filters.leaveTypeId ? { leaveTypeId: filters.leaveTypeId } : {}),
        ...(filters.includeInactive ? {} : {}),
      },
      include: POLICY_INCLUDE,
      orderBy: [{ leaveType: { sortOrder: 'asc' } }, { isActive: 'desc' }, { effectiveFrom: 'desc' }],
    });
    return rows.map(toRow);
  }

  async getById(id: string, db: PrismaClient): Promise<LeavePolicyRow | null> {
    const p = await db.leavePolicy.findFirst({ where: { id, deletedAt: null }, include: POLICY_INCLUDE });
    return p ? toRow(p) : null;
  }

  private buildData(input: CreateLeavePolicyInput | Record<string, unknown>): Prisma.LeavePolicyUncheckedUpdateInput {
    const data: Prisma.LeavePolicyUncheckedUpdateInput = {};
    const i = input as Record<string, unknown>;

    if (typeof i.name === 'string') data.name = i.name.trim();
    if ('description' in i) data.description = (i.description as string | null) ?? null;
    if (typeof i.accrualBasis === 'string' && VALID_ACCRUAL_BASIS.includes(i.accrualBasis)) {
      data.accrualBasis = i.accrualBasis as AccrualBasis;
    }
    if ('accrualRate' in i) data.accrualRate = numOrNull(i.accrualRate);
    if ('maxBalance' in i) data.maxBalance = numOrNull(i.maxBalance);
    if ('carryOverLimit' in i) data.carryOverLimit = numOrNull(i.carryOverLimit);
    if ('carryOverExpiryMonths' in i) data.carryOverExpiryMonths = numOrNull(i.carryOverExpiryMonths);
    if (typeof i.paidPercent === 'number' || typeof i.paidPercent === 'string') data.paidPercent = numOrDefault(i.paidPercent, 100);
    if (typeof i.waitingPeriodMonths === 'number' || typeof i.waitingPeriodMonths === 'string') {
      data.waitingPeriodMonths = numOrDefault(i.waitingPeriodMonths, 0);
    }
    if (typeof i.requiresApproval === 'boolean') data.requiresApproval = i.requiresApproval;
    if ('advanceNoticeDays' in i) data.advanceNoticeDays = numOrNull(i.advanceNoticeDays);
    if ('documentRequiredAfterDays' in i) data.documentRequiredAfterDays = numOrNull(i.documentRequiredAfterDays);
    if ('maxDaysPerRequest' in i) data.maxDaysPerRequest = numOrNull(i.maxDaysPerRequest);
    if ('maxConcurrentOnLeave' in i) data.maxConcurrentOnLeave = numOrNull(i.maxConcurrentOnLeave);
    if (typeof i.appliesToAll === 'boolean') data.appliesToAll = i.appliesToAll;
    if ('employmentTypes' in i) data.employmentTypes = normalizeEmploymentTypes(i.employmentTypes);
    if (typeof i.minTenureMonths === 'number' || typeof i.minTenureMonths === 'string') data.minTenureMonths = numOrDefault(i.minTenureMonths, 0);
    if ('departmentIds' in i && Array.isArray(i.departmentIds)) {
      data.departmentIds = (i.departmentIds as unknown[]).filter((v): v is string => typeof v === 'string');
    }
    if (typeof i.isActive === 'boolean') data.isActive = i.isActive;
    if (typeof i.effectiveFrom === 'string' && i.effectiveFrom) data.effectiveFrom = new Date(i.effectiveFrom);
    if ('effectiveTo' in i) data.effectiveTo = i.effectiveTo ? new Date(i.effectiveTo as string) : null;
    if ('deletedAt' in i && i.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in i && typeof i.archivedAt === 'string') data.deletedAt = new Date();

    return data;
  }

  /** Deactivates the currently active policy (if any) for a (leaveTypeId, scopeWorkspaceId) pair. */
  private async supersedeActive(
    leaveTypeId: string,
    scopeWorkspaceId: string | null,
    effectiveFrom: Date,
    db: PrismaClient,
    excludeId?: string,
  ): Promise<void> {
    await db.leavePolicy.updateMany({
      where: {
        leaveTypeId,
        workspaceId: scopeWorkspaceId,
        isActive: true,
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      data: { isActive: false, effectiveTo: effectiveFrom },
    });
  }

  async create(input: CreateLeavePolicyInput, workspaceId: string, db: PrismaClient): Promise<LeavePolicyRow> {
    if (!input.leaveTypeId) throw new Error('Leave type is required');
    if (!input.name?.trim()) throw new Error('Policy name is required');

    assertPolicyRules(input);

    const leaveType = await db.leaveType.findFirst({ where: { id: input.leaveTypeId, deletedAt: null } });
    if (!leaveType) throw new Error('Leave type not found');

    const scopeWorkspaceId = input.scope === 'tenant' ? null : workspaceId;
    const isActive = input.isActive ?? true;
    const effectiveFrom = input.effectiveFrom ? new Date(input.effectiveFrom) : new Date();

    if (isActive) {
      await this.supersedeActive(input.leaveTypeId, scopeWorkspaceId, effectiveFrom, db);
    }

    const created = await db.leavePolicy.create({
      data: {
        leaveTypeId: input.leaveTypeId,
        workspaceId: scopeWorkspaceId,
        name: input.name.trim(),
        description: input.description ?? null,
        accrualBasis: VALID_ACCRUAL_BASIS.includes(input.accrualBasis ?? '') ? (input.accrualBasis as AccrualBasis) : 'MONTHLY',
        accrualRate: numOrNull(input.accrualRate),
        maxBalance: numOrNull(input.maxBalance),
        carryOverLimit: numOrNull(input.carryOverLimit),
        carryOverExpiryMonths: numOrNull(input.carryOverExpiryMonths),
        paidPercent: numOrDefault(input.paidPercent, 100),
        waitingPeriodMonths: numOrDefault(input.waitingPeriodMonths, 0),
        requiresApproval: input.requiresApproval ?? true,
        advanceNoticeDays: numOrNull(input.advanceNoticeDays),
        documentRequiredAfterDays: numOrNull(input.documentRequiredAfterDays),
        maxDaysPerRequest: numOrNull(input.maxDaysPerRequest),
        maxConcurrentOnLeave: numOrNull(input.maxConcurrentOnLeave),
        appliesToAll: input.appliesToAll ?? true,
        employmentTypes: normalizeEmploymentTypes(input.employmentTypes),
        minTenureMonths: numOrDefault(input.minTenureMonths, 0),
        departmentIds: input.departmentIds ?? [],
        isActive,
        effectiveFrom,
        effectiveTo: input.effectiveTo ? new Date(input.effectiveTo) : null,
      },
      include: POLICY_INCLUDE,
    });
    return toRow(created);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<LeavePolicyRow> {
    const existing = await db.leavePolicy.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new Error('Leave policy not found');

    assertPolicyRules(patch);
    const data = this.buildData(patch);

    // Activating this policy (explicitly, or leaving isActive untouched while it already is) supersedes siblings in scope.
    const willBeActive = data.isActive === undefined ? existing.isActive : Boolean(data.isActive);
    if (willBeActive && data.isActive === true) {
      const effectiveFrom = (data.effectiveFrom as Date | undefined) ?? existing.effectiveFrom;
      await this.supersedeActive(existing.leaveTypeId, existing.workspaceId, effectiveFrom, db, id);
    }

    const updated = await db.leavePolicy.update({ where: { id }, data, include: POLICY_INCLUDE });
    return toRow(updated);
  }

  async softDelete(id: string, db: PrismaClient): Promise<void> {
    const existing = await db.leavePolicy.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Leave policy not found');
    await db.leavePolicy.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
  }

  async duplicate(id: string, workspaceId: string, db: PrismaClient): Promise<LeavePolicyRow> {
    const source = await db.leavePolicy.findFirst({ where: { id, deletedAt: null } });
    if (!source) throw new Error('Leave policy not found');

    const created = await db.leavePolicy.create({
      data: {
        leaveTypeId: source.leaveTypeId,
        workspaceId: source.workspaceId,
        name: `${source.name} (copy)`,
        description: source.description,
        accrualBasis: source.accrualBasis,
        accrualRate: source.accrualRate,
        maxBalance: source.maxBalance,
        carryOverLimit: source.carryOverLimit,
        carryOverExpiryMonths: source.carryOverExpiryMonths,
        paidPercent: source.paidPercent,
        waitingPeriodMonths: source.waitingPeriodMonths,
        requiresApproval: source.requiresApproval,
        advanceNoticeDays: source.advanceNoticeDays,
        documentRequiredAfterDays: source.documentRequiredAfterDays,
        maxDaysPerRequest: source.maxDaysPerRequest,
        maxConcurrentOnLeave: source.maxConcurrentOnLeave,
        appliesToAll: source.appliesToAll,
        employmentTypes: source.employmentTypes,
        minTenureMonths: source.minTenureMonths,
        departmentIds: source.departmentIds,
        isActive: false,
        effectiveFrom: new Date(),
        effectiveTo: null,
      },
      include: POLICY_INCLUDE,
    });
    return toRow(created);
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.leavePolicy.updateMany({ where: { id: { in: ids } }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.leavePolicy.updateMany({ where: { id: { in: ids }, deletedAt: null }, data: { deletedAt: new Date(), isActive: false } });
    return res.count;
  }
}

export const leavePolicyService = new LeavePolicyService();
