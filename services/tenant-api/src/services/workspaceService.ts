import { REAL_STAFF } from '../utils/placeholderOwner';
import type { PrismaClient, Prisma } from '@prisma/tenant-client';
import { invalidateEffectivePermissions } from '../utils/effectivePermissions';

/* ────────────────────────────────────────────────────────────────────
   Workspace service — full lifecycle of workspaces within a tenant.
   System roles (Role.workspaceId === null) are org-wide by design (see
   packages/shared-types/src/rbacSeed.ts), so a new workspace needs no
   role/permission seeding of its own — existing org-wide RoleAssignments
   apply automatically via the `OR: [{workspaceId: null}, {workspaceId}]`
   pattern used throughout the service layer.

   Deletion has two modes:
   • purge   — hard-delete everything in the workspace. Department and
               Employee FK onto Workspace with Restrict, and six models
               FK onto Employee with Restrict (explicit or Prisma-default
               for required relations), so deletion runs in an order that
               clears each Restrict before the final workspace.delete()
               cascade. AuditLog/ActivityLog survive with workspaceId=null.
   • migrate — rewrite workspaceId from source to target across every
               workspace-scoped model (including the four tables that
               carry workspaceId with no FK), merging departments by
               name, merging memberships, dropping permission caches and
               suffix-renaming rows that would collide with a
               [workspaceId, name]-style unique in the target.
──────────────────────────────────────────────────────────────────── */

export interface CreateWorkspaceInput {
  name: string;
  description?: string;
  timezone?: string;
}

export interface UpdateWorkspaceInput {
  name?: string;
  description?: string | null;
  timezone?: string | null;
}

export interface WorkspaceRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  timezone: string | null;
  isDefault: boolean;
  createdAt: string;
}

export interface WorkspaceListRow extends WorkspaceRow {
  counts: { members: number; employees: number };
}

export interface EmployeeConflict {
  employeeId: string;
  name: string;
  email: string;
  field: 'userId' | 'email' | 'employeeNumber';
  value: string;
}

export interface DeleteImpact {
  workspace: { id: string; name: string; slug: string; isDefault: boolean };
  isLastWorkspace: boolean;
  counts: {
    members: number;
    employees: number;
    departments: number;
    offices: number;
    attendance: number;
    leaveRequests: number;
    payrollRuns: number;
    documents: number;
    assets: number;
    jobs: number;
    projects: number;
    announcements: number;
  };
  migrate?: {
    targetWorkspaceId: string;
    conflicts: EmployeeConflict[];
    mergeableDepartments: string[];
  };
}

export type DeleteWorkspaceOptions =
  | { mode: 'purge' }
  | { mode: 'migrate'; targetWorkspaceId: string };

export interface DeleteResult {
  mode: 'purge' | 'migrate';
  deletedWorkspaceId: string;
  deletedWorkspaceName: string;
  targetWorkspaceId?: string;
  defaultTransferredTo?: string;
}

function httpError(message: string, statusCode: number, extra?: Record<string, unknown>): Error {
  return Object.assign(new Error(message), { statusCode, ...extra });
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-+|-+$)/g, '');
  return base || 'workspace';
}

type Tx = Prisma.TransactionClient;

/* Tables with a [workspaceId, <key>] unique: colliding source rows get a
   deterministic suffix before the move. `extraKeys` are the other columns
   of the unique (collision detection only — never rewritten). Machine-facing
   keys use a plain '-' separator; display names use ' — '. */
interface RenameMoveSpec {
  delegate: string;
  keyField: string;
  extraKeys?: string[];
  separator: string;
}

const RENAME_MOVE_SPECS: RenameMoveSpec[] = [
  { delegate: 'office', keyField: 'name', separator: ' — ' },
  { delegate: 'approvalWorkflow', keyField: 'name', extraKeys: ['module'], separator: ' — ' },
  { delegate: 'schedule', keyField: 'name', separator: ' — ' },
  { delegate: 'shiftTemplate', keyField: 'name', separator: ' — ' },
  { delegate: 'roster', keyField: 'name', separator: ' — ' },
  { delegate: 'biometricDevice', keyField: 'serialNumber', separator: '-' },
  { delegate: 'holiday', keyField: 'name', extraKeys: ['date'], separator: ' — ' },
  { delegate: 'payrollRun', keyField: 'period', extraKeys: ['type'], separator: '-' },
  { delegate: 'benefitPlan', keyField: 'name', separator: ' — ' },
  { delegate: 'jobTemplate', keyField: 'title', separator: ' — ' },
  { delegate: 'onboardingTemplate', keyField: 'name', separator: ' — ' },
  { delegate: 'offboardingTemplate', keyField: 'name', separator: ' — ' },
  { delegate: 'asset', keyField: 'tag', separator: '-' },
  { delegate: 'documentFolder', keyField: 'name', separator: ' — ' },
  { delegate: 'channel', keyField: 'name', separator: ' — ' },
  { delegate: 'compliancePolicy', keyField: 'name', extraKeys: ['version'], separator: ' — ' },
  { delegate: 'attendancePolicy', keyField: 'name', separator: ' — ' },
  { delegate: 'overtimePolicy', keyField: 'name', separator: ' — ' },
  { delegate: 'salaryStructure', keyField: 'name', separator: ' — ' },
  { delegate: 'taxScheme', keyField: 'name', separator: ' — ' },
];

/* Everything else that carries a workspaceId column moves with a plain
   updateMany. Derived from the schema (awk over workspaceId columns), minus
   the specially-handled models above and Department/Employee/membership/RBAC.
   MUST include the four no-FK workspaceId tables (assetHistory,
   assetMaintenance, announcementReaction, announcementView) — nothing else
   re-homes them — and AuditLog/ActivityLog so history follows the data.
   Nullable-workspaceId models only match rows where workspaceId = source;
   tenant-wide (null) rows are untouched by construction. */
const PLAIN_MOVE_DELEGATES: string[] = [
  'salaryRevision', 'approvalRequest', 'punchEvent', 'attendance',
  'leaveRequest', 'leaveBalance', 'overtime', 'deviceCommand', 'expense',
  'leaveEncashment', 'performanceCycle', 'performanceReviewTemplate',
  'performanceReview', 'performanceObjective', 'performanceCalibrationEntry',
  'successionPlan', 'successionCandidate', 'workforceScenario',
  'teamPulseSurvey', 'recognition', 'award', 'rewardItem', 'rewardRedemption',
  'disciplinaryCase', 'wellnessProgram', 'job', 'interview', 'interviewPanel',
  'interviewTemplate', 'jobApplication', 'oneOnOneMeeting',
  'onboardingProcess', 'offboardingProcess', 'document', 'documentTemplate',
  'employeeDocument', 'space', 'project', 'task', 'group', 'announcement',
  'assetHistory', 'assetMaintenance', 'announcementReaction',
  'announcementView', 'complianceDocument', 'complianceTraining',
  'employeeCertification', 'documentRequirement', 'employeeComplianceDoc',
  'employeeVisaRecord', 'auditFinding', 'complianceReport', 'auditLog',
  'activityLog', 'leavePolicy', 'leaveLedgerEntry', 'employeeCompensation',
];

function toRow(w: {
  id: string; name: string; slug: string; description: string | null;
  timezone: string | null; isDefault: boolean; createdAt: Date;
}): WorkspaceRow {
  return {
    id: w.id,
    name: w.name,
    slug: w.slug,
    description: w.description,
    timezone: w.timezone,
    isDefault: w.isDefault,
    createdAt: w.createdAt.toISOString(),
  };
}

export class WorkspaceService {
  async create(
    input: CreateWorkspaceInput,
    actingUserId: string,
    maxWorkspaces: number,
    db: PrismaClient,
  ): Promise<WorkspaceRow> {
    const name = input.name?.trim();
    if (!name) throw httpError('Workspace name is required', 400);
    if (name.length > 100) throw httpError('Workspace name must be 100 characters or fewer', 400);

    const base = slugify(name);
    let slug = base;
    let suffix = 2;
    // Slugs are globally unique — loop until a free one is found.
    while (await db.workspace.findUnique({ where: { slug }, select: { id: true } })) {
      slug = `${base}-${suffix++}`;
    }

    const workspace = await db.$transaction(async (tx) => {
      // One at a time per company, so two requests can't both take the last place.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('orbitahr:workspaces'))`;
      if ((await tx.workspace.count({ where: { deletedAt: null } })) >= maxWorkspaces) {
        throw httpError(
          `Your package includes ${maxWorkspaces} workspace${maxWorkspaces === 1 ? '' : 's'}. Contact your administrator to upgrade and add more.`,
          403,
        );
      }
      const created = await tx.workspace.create({
        data: {
          name,
          slug,
          description: input.description?.trim() || null,
          timezone: input.timezone?.trim() || null,
          isDefault: false,
        },
      });
      await tx.workspaceMembership.create({
        data: {
          userId: actingUserId,
          workspaceId: created.id,
          status: 'ACTIVE',
          isDefault: false,
        },
      });
      return created;
    });

    return toRow(workspace);
  }

  async list(db: PrismaClient): Promise<WorkspaceListRow[]> {
    const workspaces = await db.workspace.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'asc' },
      include: {
        _count: {
          select: {
            memberships: { where: { status: 'ACTIVE', deletedAt: null } },
            employees: { where: { deletedAt: null, ...REAL_STAFF } },
          },
        },
      },
    });
    return workspaces.map((w) => ({
      ...toRow(w),
      counts: { members: w._count.memberships, employees: w._count.employees },
    }));
  }

  async getById(id: string, db: PrismaClient): Promise<WorkspaceListRow> {
    const w = await db.workspace.findFirst({
      where: { id, deletedAt: null },
      include: {
        _count: {
          select: {
            memberships: { where: { status: 'ACTIVE', deletedAt: null } },
            employees: { where: { deletedAt: null, ...REAL_STAFF } },
          },
        },
      },
    });
    if (!w) throw httpError('Workspace not found', 404);
    return {
      ...toRow(w),
      counts: { members: w._count.memberships, employees: w._count.employees },
    };
  }

  async update(id: string, patch: UpdateWorkspaceInput, db: PrismaClient): Promise<WorkspaceRow> {
    const existing = await db.workspace.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw httpError('Workspace not found', 404);

    const data: Record<string, unknown> = {};
    if (patch.name !== undefined) {
      const name = patch.name?.trim();
      if (!name) throw httpError('Workspace name cannot be empty', 400);
      if (name.length > 100) throw httpError('Workspace name must be 100 characters or fewer', 400);
      data.name = name;
    }
    // Explicit null clears; undefined leaves untouched. Slug is immutable —
    // it is a stable identifier referenced by URLs and integrations.
    if (patch.description !== undefined) data.description = patch.description?.trim() || null;
    if (patch.timezone !== undefined) data.timezone = patch.timezone?.trim() || null;

    if (Object.keys(data).length === 0) return toRow(existing);
    const updated = await db.workspace.update({ where: { id }, data });
    return toRow(updated);
  }

  async setDefault(id: string, db: PrismaClient): Promise<WorkspaceRow> {
    const existing = await db.workspace.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw httpError('Workspace not found', 404);
    if (existing.isDefault) return toRow(existing);

    const [, updated] = await db.$transaction([
      db.workspace.updateMany({
        where: { isDefault: true, id: { not: id } },
        data: { isDefault: false },
      }),
      db.workspace.update({ where: { id }, data: { isDefault: true } }),
    ]);
    return toRow(updated);
  }

  async getDeleteImpact(
    id: string,
    targetWorkspaceId: string | undefined,
    db: PrismaClient,
  ): Promise<DeleteImpact> {
    const workspace = await db.workspace.findFirst({ where: { id, deletedAt: null } });
    if (!workspace) throw httpError('Workspace not found', 404);

    const [others, members, employees, departments, offices, attendance, leaveRequests, payrollRuns, documents, assets, jobs, projects, announcements] =
      await Promise.all([
        db.workspace.count({ where: { id: { not: id }, deletedAt: null } }),
        db.workspaceMembership.count({ where: { workspaceId: id, status: 'ACTIVE', deletedAt: null } }),
        db.employee.count({ where: { workspaceId: id, deletedAt: null } }),
        db.department.count({ where: { workspaceId: id, deletedAt: null } }),
        db.office.count({ where: { workspaceId: id, deletedAt: null } }),
        db.attendance.count({ where: { workspaceId: id, deletedAt: null } }),
        db.leaveRequest.count({ where: { workspaceId: id, deletedAt: null } }),
        db.payrollRun.count({ where: { workspaceId: id, deletedAt: null } }),
        db.document.count({ where: { workspaceId: id, deletedAt: null } }),
        db.asset.count({ where: { workspaceId: id, deletedAt: null } }),
        db.job.count({ where: { workspaceId: id, deletedAt: null } }),
        db.project.count({ where: { workspaceId: id, deletedAt: null } }),
        db.announcement.count({ where: { workspaceId: id, deletedAt: null } }),
      ]);

    const impact: DeleteImpact = {
      workspace: { id: workspace.id, name: workspace.name, slug: workspace.slug, isDefault: workspace.isDefault },
      isLastWorkspace: others === 0,
      counts: {
        members, employees, departments, offices, attendance, leaveRequests,
        payrollRuns, documents, assets, jobs, projects, announcements,
      },
    };

    if (targetWorkspaceId) {
      if (targetWorkspaceId === id) throw httpError('Target workspace cannot be the workspace being deleted', 400);
      const target = await db.workspace.findFirst({ where: { id: targetWorkspaceId, deletedAt: null } });
      if (!target) throw httpError('Target workspace not found', 404);

      const [conflicts, sourceDepts, targetDepts] = await Promise.all([
        this.findEmployeeConflicts(id, targetWorkspaceId, db),
        db.department.findMany({ where: { workspaceId: id, deletedAt: null }, select: { name: true } }),
        db.department.findMany({ where: { workspaceId: targetWorkspaceId, deletedAt: null }, select: { name: true } }),
      ]);
      const targetNames = new Set(targetDepts.map((d) => d.name));
      impact.migrate = {
        targetWorkspaceId,
        conflicts,
        mergeableDepartments: sourceDepts.map((d) => d.name).filter((n) => targetNames.has(n)),
      };
    }

    return impact;
  }

  async remove(id: string, opts: DeleteWorkspaceOptions, db: PrismaClient): Promise<DeleteResult> {
    const workspace = await db.workspace.findFirst({ where: { id, deletedAt: null } });
    if (!workspace) throw httpError('Workspace not found', 404);

    const otherCount = await db.workspace.count({ where: { id: { not: id }, deletedAt: null } });
    if (otherCount === 0) throw httpError('Cannot delete the only workspace', 400);

    if (opts.mode === 'migrate') {
      if (opts.targetWorkspaceId === id) {
        throw httpError('Target workspace cannot be the workspace being deleted', 400);
      }
      const target = await db.workspace.findFirst({
        where: { id: opts.targetWorkspaceId, deletedAt: null },
      });
      if (!target) throw httpError('Target workspace not found', 404);

      const conflicts = await this.findEmployeeConflicts(id, opts.targetWorkspaceId, db);
      if (conflicts.length > 0) {
        throw httpError('Employee conflicts prevent migration', 409, { conflicts });
      }

      const result = await db.$transaction(
        (tx) => this.migrateAndDelete(tx, workspace, target),
        { timeout: 300_000, maxWait: 10_000 },
      );
      // Caches for both workspaces are cleared inside the transaction; this
      // post-commit sweep covers rows recomputed by concurrent requests
      // between the in-transaction delete and commit.
      await invalidateEffectivePermissions(db, { workspaceId: opts.targetWorkspaceId });
      return result;
    }

    return db.$transaction(
      (tx) => this.purgeAndDelete(tx, workspace),
      { timeout: 120_000, maxWait: 10_000 },
    );
  }

  /* Employee collisions against target uniques [workspaceId, userId|email|
     employeeNumber]. Includes soft-deleted rows on BOTH sides — the DB
     uniques don't know about deletedAt, so a soft-deleted target employee
     still collides with a moving source row. */
  private async findEmployeeConflicts(
    sourceId: string,
    targetId: string,
    db: PrismaClient,
  ): Promise<EmployeeConflict[]> {
    const [targetRows, sourceRows] = await Promise.all([
      db.employee.findMany({
        where: { workspaceId: targetId },
        select: { userId: true, email: true, employeeNumber: true },
      }),
      db.employee.findMany({
        where: { workspaceId: sourceId },
        select: { id: true, firstName: true, lastName: true, userId: true, email: true, employeeNumber: true },
      }),
    ]);

    const targetUserIds = new Set(targetRows.map((e) => e.userId).filter(Boolean));
    const targetEmails = new Set(targetRows.map((e) => e.email.toLowerCase()));
    const targetNumbers = new Set(targetRows.map((e) => e.employeeNumber).filter(Boolean));

    const conflicts: EmployeeConflict[] = [];
    for (const e of sourceRows) {
      const name = `${e.firstName} ${e.lastName}`.trim();
      if (e.userId && targetUserIds.has(e.userId)) {
        conflicts.push({ employeeId: e.id, name, email: e.email, field: 'userId', value: e.userId });
      } else if (targetEmails.has(e.email.toLowerCase())) {
        conflicts.push({ employeeId: e.id, name, email: e.email, field: 'email', value: e.email });
      } else if (e.employeeNumber && targetNumbers.has(e.employeeNumber)) {
        conflicts.push({ employeeId: e.id, name, email: e.email, field: 'employeeNumber', value: e.employeeNumber });
      }
    }
    return conflicts;
  }

  /* ── Purge — hard delete in Restrict-clearing order ─────────────── */
  private async purgeAndDelete(
    tx: Tx,
    workspace: { id: string; name: string; isDefault: boolean },
  ): Promise<DeleteResult> {
    const id = workspace.id;
    const viaEmployee = { employee: { workspaceId: id } };

    // 1-2. Required employee FKs with no onDelete (Prisma-default Restrict);
    // neither table carries workspaceId, so reach them through relations.
    await tx.awardNomination.deleteMany({
      where: {
        OR: [
          { award: { workspaceId: id } },
          { nominee: { workspaceId: id } },
          { nominatedBy: { workspaceId: id } },
        ],
      },
    });
    await tx.rewardRedemption.deleteMany({ where: { OR: [{ workspaceId: id }, viaEmployee] } });
    // 3. PayrollItem has no workspaceId column either.
    await tx.payrollItem.deleteMany({
      where: { OR: [{ payrollRun: { workspaceId: id } }, viaEmployee] },
    });
    // 4-9. Explicit Restrict FKs onto Employee.
    await tx.salaryRevision.deleteMany({ where: { OR: [{ workspaceId: id }, viaEmployee] } });
    await tx.leaveEncashment.deleteMany({ where: { OR: [{ workspaceId: id }, viaEmployee] } });
    await tx.disciplinaryCase.deleteMany({ where: { OR: [{ workspaceId: id }, viaEmployee] } });
    await tx.leaveLedgerEntry.deleteMany({ where: { OR: [{ workspaceId: id }, viaEmployee] } });
    await tx.employeeCompensation.deleteMany({ where: { OR: [{ workspaceId: id }, viaEmployee] } });
    // Expense.employee is now Restrict (financial-record protection), so it must
    // be cleared before employees rather than relying on the old employee cascade.
    await tx.expense.deleteMany({ where: { OR: [{ workspaceId: id }, viaEmployee] } });
    // 9-10. The two Restrict FKs onto Workspace itself.
    await tx.employee.deleteMany({ where: { workspaceId: id } });
    await tx.department.deleteMany({ where: { workspaceId: id } });

    // 11. Keep the exactly-one-default invariant. The partial unique index
    // workspace_default_uq allows only ONE live default at any instant, so
    // the doomed workspace must be demoted before its successor is promoted.
    let defaultTransferredTo: string | undefined;
    if (workspace.isDefault) {
      const successor = await tx.workspace.findFirst({
        where: { id: { not: id }, deletedAt: null },
        orderBy: { createdAt: 'asc' },
        select: { id: true },
      });
      if (successor) {
        await tx.workspace.update({ where: { id }, data: { isDefault: false } });
        await tx.workspace.update({ where: { id: successor.id }, data: { isDefault: true } });
        defaultTransferredTo = successor.id;
      }
    }

    // 12. Cascade wipes the remaining workspace-scoped models, including the
    // no-FK orphan tables via their Asset/Announcement parents. AuditLog and
    // ActivityLog keep their rows with workspaceId = null (SetNull).
    await tx.workspace.delete({ where: { id } });

    return {
      mode: 'purge',
      deletedWorkspaceId: id,
      deletedWorkspaceName: workspace.name,
      defaultTransferredTo,
    };
  }

  /* ── Migrate — rewrite workspaceId source → target, then delete ─── */
  private async migrateAndDelete(
    tx: Tx,
    source: { id: string; name: string; slug: string; isDefault: boolean },
    target: { id: string; name: string },
  ): Promise<DeleteResult> {
    const sourceId = source.id;
    const targetId = target.id;

    // (1) Departments — merge by exact name onto a LIVE target department;
    // a source department colliding only with a soft-deleted target row is
    // suffix-renamed instead (the DB unique still applies to dead rows).
    const [sourceDepts, targetDepts] = await Promise.all([
      tx.department.findMany({ where: { workspaceId: sourceId }, select: { id: true, name: true } }),
      tx.department.findMany({ where: { workspaceId: targetId }, select: { id: true, name: true, deletedAt: true } }),
    ]);
    const liveTargetByName = new Map(targetDepts.filter((d) => !d.deletedAt).map((d) => [d.name, d.id]));
    const allTargetNames = new Set(targetDepts.map((d) => d.name));

    for (const dept of sourceDepts) {
      const mergeInto = liveTargetByName.get(dept.name);
      if (mergeInto) {
        // Remap every reference to the source department, then drop it.
        await tx.employee.updateMany({ where: { departmentId: dept.id }, data: { departmentId: mergeInto } });
        await tx.employeeAssignment.updateMany({ where: { departmentId: dept.id }, data: { departmentId: mergeInto } });
        await tx.roster.updateMany({ where: { departmentId: dept.id }, data: { departmentId: mergeInto } });
        await tx.successionPlan.updateMany({ where: { departmentId: dept.id }, data: { departmentId: mergeInto } });
        await tx.job.updateMany({ where: { departmentId: dept.id }, data: { departmentId: mergeInto } });
        await tx.jobTemplate.updateMany({ where: { departmentId: dept.id }, data: { departmentId: mergeInto } });
        await tx.department.updateMany({ where: { parentId: dept.id }, data: { parentId: mergeInto } });
        // Non-FK departmentId columns.
        await tx.group.updateMany({ where: { departmentId: dept.id }, data: { departmentId: mergeInto } });
        await tx.announcementView.updateMany({ where: { departmentId: dept.id }, data: { departmentId: mergeInto } });
        // departmentIds String[] policy filters (no FK) — rewrite in place.
        await tx.$executeRaw`UPDATE "LeavePolicy" SET "departmentIds" = array_replace("departmentIds", ${dept.id}, ${mergeInto}) WHERE ${dept.id} = ANY("departmentIds")`;
        await tx.$executeRaw`UPDATE "AttendancePolicy" SET "departmentIds" = array_replace("departmentIds", ${dept.id}, ${mergeInto}) WHERE ${dept.id} = ANY("departmentIds")`;
        await tx.$executeRaw`UPDATE "OvertimePolicy" SET "departmentIds" = array_replace("departmentIds", ${dept.id}, ${mergeInto}) WHERE ${dept.id} = ANY("departmentIds")`;
        await tx.department.delete({ where: { id: dept.id } });
      } else {
        if (allTargetNames.has(dept.name)) {
          const renamed = this.suffixed(dept.name, source.slug, ' — ', allTargetNames);
          await tx.department.update({ where: { id: dept.id }, data: { name: renamed } });
          allTargetNames.add(renamed);
        } else {
          allTargetNames.add(dept.name);
        }
      }
    }
    await tx.department.updateMany({ where: { workspaceId: sourceId }, data: { workspaceId: targetId } });

    // (2) Employees — conflicts pre-checked before the transaction; a race
    // between check and commit still aborts safely via the DB unique (P2002).
    await tx.employee.updateMany({ where: { workspaceId: sourceId }, data: { workspaceId: targetId } });

    // (3) Memberships — merge on [userId, workspaceId]. Users in both
    // workspaces keep their target membership; their moved Employee row is
    // re-pointed at it (membershipId went null via SetNull on delete).
    const [sourceMemberships, targetMemberships] = await Promise.all([
      tx.workspaceMembership.findMany({ where: { workspaceId: sourceId } }),
      tx.workspaceMembership.findMany({ where: { workspaceId: targetId }, select: { id: true, userId: true, isDefault: true } }),
    ]);
    const targetByUser = new Map(targetMemberships.map((m) => [m.userId, m]));
    for (const m of sourceMemberships) {
      const existing = targetByUser.get(m.userId);
      if (existing) {
        await tx.workspaceMembership.delete({ where: { id: m.id } });
        await tx.employee.updateMany({
          where: { workspaceId: targetId, userId: m.userId, membershipId: null },
          data: { membershipId: existing.id },
        });
        if (m.isDefault && !existing.isDefault) {
          await tx.workspaceMembership.update({ where: { id: existing.id }, data: { isDefault: true } });
        }
      } else {
        await tx.workspaceMembership.update({ where: { id: m.id }, data: { workspaceId: targetId } });
      }
    }

    // (4) Workspace-kind roles — rename on [workspaceId, name] collision.
    const [sourceRoles, targetRoles] = await Promise.all([
      tx.role.findMany({ where: { workspaceId: sourceId }, select: { id: true, name: true } }),
      tx.role.findMany({ where: { workspaceId: targetId }, select: { name: true } }),
    ]);
    const targetRoleNames = new Set(targetRoles.map((r) => r.name));
    for (const role of sourceRoles) {
      if (targetRoleNames.has(role.name)) {
        const renamed = this.suffixed(role.name, source.slug, ' — ', targetRoleNames);
        await tx.role.update({ where: { id: role.id }, data: { name: renamed } });
        targetRoleNames.add(renamed);
      } else {
        targetRoleNames.add(role.name);
      }
    }
    await tx.role.updateMany({ where: { workspaceId: sourceId }, data: { workspaceId: targetId } });

    // (5) RoleAssignments — drop rows that would duplicate [userId, roleId,
    // workspaceId] in the target, move the rest.
    const [sourceAssignments, targetAssignments] = await Promise.all([
      tx.roleAssignment.findMany({ where: { workspaceId: sourceId }, select: { id: true, userId: true, roleId: true } }),
      tx.roleAssignment.findMany({ where: { workspaceId: targetId }, select: { userId: true, roleId: true } }),
    ]);
    const targetAssignmentKeys = new Set(targetAssignments.map((a) => `${a.userId}:${a.roleId}`));
    const duplicateAssignmentIds = sourceAssignments
      .filter((a) => targetAssignmentKeys.has(`${a.userId}:${a.roleId}`))
      .map((a) => a.id);
    if (duplicateAssignmentIds.length > 0) {
      await tx.roleAssignment.deleteMany({ where: { id: { in: duplicateAssignmentIds } } });
    }
    await tx.roleAssignment.updateMany({ where: { workspaceId: sourceId }, data: { workspaceId: targetId } });

    // (6) Permission caches are recomputed lazily — drop, never move.
    await tx.effectivePermissionCache.deleteMany({ where: { workspaceId: { in: [sourceId, targetId] } } });

    // (7) Tables with a [workspaceId, key] unique — suffix colliding source
    // rows, then move. Delegate access is untyped by necessity (20 tables,
    // heterogeneous key columns); the spec list pins the real field names.
    for (const spec of RENAME_MOVE_SPECS) {
      await this.renameCollisionsAndMove(tx, spec, sourceId, targetId, source.slug);
    }

    // (8) Everything else moves with a plain updateMany — including the four
    // no-FK workspaceId tables and AuditLog/ActivityLog (history follows data).
    for (const delegate of PLAIN_MOVE_DELEGATES) {
      await (tx as any)[delegate].updateMany({
        where: { workspaceId: sourceId },
        data: { workspaceId: targetId },
      });
    }

    // (9) Keep the exactly-one-default invariant — demote the source before
    // promoting the target (workspace_default_uq allows one live default).
    let defaultTransferredTo: string | undefined;
    if (source.isDefault) {
      await tx.workspace.update({ where: { id: sourceId }, data: { isDefault: false } });
      await tx.workspace.update({ where: { id: targetId }, data: { isDefault: true } });
      defaultTransferredTo = targetId;
    }

    // (10) Nothing workspace-scoped remains; cascade only clears the
    // memberships/roles deliberately deduplicated above.
    await tx.workspace.delete({ where: { id: sourceId } });

    return {
      mode: 'migrate',
      deletedWorkspaceId: sourceId,
      deletedWorkspaceName: source.name,
      targetWorkspaceId: targetId,
      defaultTransferredTo,
    };
  }

  private async renameCollisionsAndMove(
    tx: Tx,
    spec: RenameMoveSpec,
    sourceId: string,
    targetId: string,
    sourceSlug: string,
  ): Promise<void> {
    const delegate = (tx as any)[spec.delegate];
    const keySelect: Record<string, boolean> = { [spec.keyField]: true };
    for (const k of spec.extraKeys ?? []) keySelect[k] = true;

    const targetRows: Record<string, unknown>[] = await delegate.findMany({
      where: { workspaceId: targetId },
      select: keySelect,
    });
    if (targetRows.length === 0) {
      await delegate.updateMany({ where: { workspaceId: sourceId }, data: { workspaceId: targetId } });
      return;
    }

    const keyOf = (row: Record<string, unknown>, keyValue: unknown): string =>
      JSON.stringify([
        keyValue,
        ...(spec.extraKeys ?? []).map((k) => (row[k] instanceof Date ? (row[k] as Date).toISOString() : row[k])),
      ]);
    const taken = new Set(targetRows.map((r) => keyOf(r, r[spec.keyField])));

    const sourceRows: Record<string, unknown>[] = await delegate.findMany({
      where: { workspaceId: sourceId },
      select: { id: true, ...keySelect },
    });
    for (const row of sourceRows) {
      const currentKey = keyOf(row, row[spec.keyField]);
      if (!taken.has(currentKey)) {
        taken.add(currentKey);
        continue;
      }
      const renamed = this.suffixed(
        String(row[spec.keyField]),
        sourceSlug,
        spec.separator,
        taken,
        (candidate) => keyOf(row, candidate),
      );
      await delegate.update({ where: { id: row.id }, data: { [spec.keyField]: renamed } });
      taken.add(keyOf(row, renamed));
    }
    await delegate.updateMany({ where: { workspaceId: sourceId }, data: { workspaceId: targetId } });
  }

  /* Deterministic collision suffix: "Value — slug", then "Value — slug-2", …
     `keyOf` maps a candidate value into the composite-key space when the
     unique spans extra columns. */
  private suffixed(
    value: string,
    sourceSlug: string,
    separator: string,
    taken: Set<string>,
    keyOf: (candidate: string) => string = (c) => JSON.stringify([c]),
  ): string {
    let candidate = `${value}${separator}${sourceSlug}`;
    let n = 2;
    while (taken.has(keyOf(candidate))) {
      candidate = `${value}${separator}${sourceSlug}-${n++}`;
    }
    return candidate;
  }
}

export const workspaceService = new WorkspaceService();
