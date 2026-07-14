import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@prisma/tenant-client';
import bcrypt from 'bcryptjs';
import { workspaceService, type EmployeeConflict } from '../services/workspaceService';
import { AuthService } from '../services/authService';

const authService = new AuthService();

/* Real-DB integration tests (repo convention — no Prisma mocks).
   Every fixture is namespaced with a unique run suffix and removed in
   afterAll; the dev DB's original default workspace is restored. */

const RUN = `wstest-${Date.now()}`;

describe('workspaceService', () => {
  let db: PrismaClient;
  let originalDefaultId: string | null = null;

  const trackedWorkspaceIds: string[] = [];
  const trackedUserIds: string[] = [];

  async function mkWorkspace(name: string, opts: { isDefault?: boolean } = {}) {
    const ws = await db.workspace.create({
      data: { name, slug: `${RUN}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, isDefault: opts.isDefault ?? false },
    });
    trackedWorkspaceIds.push(ws.id);
    return ws;
  }

  async function mkUser(email: string, passwordHash = 'dummy-hash') {
    const user = await db.user.create({
      data: { email: `${RUN}-${email}`, name: email, passwordHash, status: 'ACTIVE' },
    });
    trackedUserIds.push(user.id);
    return user;
  }

  async function mkEmployee(
    workspaceId: string,
    departmentId: string,
    email: string,
    extra: { userId?: string; employeeNumber?: string; membershipId?: string } = {},
  ) {
    return db.employee.create({
      data: {
        workspaceId,
        departmentId,
        email: `${RUN}-${email}`,
        firstName: 'Test',
        lastName: email,
        phone: '+92 300 0000000',
        jobTitle: 'Tester',
        location: 'Karachi',
        startDate: new Date('2026-01-01'),
        salary: 100000,
        ...extra,
      },
    });
  }

  beforeAll(async () => {
    db = new PrismaClient({
      datasources: {
        db: {
          url: process.env.DATABASE_URL || 'postgresql://postgres:localdb1234@localhost:5432/orbitahr_tenant_dev',
        },
      },
    });
    const currentDefault = await db.workspace.findFirst({ where: { isDefault: true, deletedAt: null } });
    originalDefaultId = currentDefault?.id ?? null;
  });

  afterAll(async () => {
    // Remove any fixture workspaces that survived their test.
    for (const id of trackedWorkspaceIds) {
      const exists = await db.workspace.findUnique({ where: { id } });
      if (exists) {
        try {
          await workspaceService.remove(id, { mode: 'purge' }, db);
        } catch {
          // last resort — leave for manual cleanup rather than corrupt state
        }
      }
    }
    for (const id of trackedUserIds) {
      await db.user.delete({ where: { id } }).catch(() => null);
    }
    if (originalDefaultId) {
      const stillThere = await db.workspace.findUnique({ where: { id: originalDefaultId } });
      if (stillThere) await workspaceService.setDefault(originalDefaultId, db);
    }
    await db.auditLog.deleteMany({ where: { resource: 'Workspace', summary: { contains: RUN } } }).catch(() => null);
    await db.$disconnect();
  });

  it('list returns workspaces with ACTIVE member and live employee counts', async () => {
    const ws = await mkWorkspace('List Counts');
    const dept = await db.department.create({ data: { workspaceId: ws.id, name: 'Eng' } });
    const activeUser = await mkUser('list-active@test.local');
    const revokedUser = await mkUser('list-revoked@test.local');
    await db.workspaceMembership.create({ data: { userId: activeUser.id, workspaceId: ws.id, status: 'ACTIVE' } });
    await db.workspaceMembership.create({ data: { userId: revokedUser.id, workspaceId: ws.id, status: 'REVOKED' } });
    await mkEmployee(ws.id, dept.id, 'list-live@test.local');
    const deleted = await mkEmployee(ws.id, dept.id, 'list-deleted@test.local');
    await db.employee.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });

    const rows = await workspaceService.list(db);
    const row = rows.find((r) => r.id === ws.id);
    expect(row).toBeDefined();
    expect(row!.counts.members).toBe(1);
    expect(row!.counts.employees).toBe(1);
  });

  it('update renames without touching slug and clears fields on explicit null', async () => {
    const ws = await mkWorkspace('Rename Me');
    await db.workspace.update({ where: { id: ws.id }, data: { description: 'old', timezone: 'UTC' } });

    const renamed = await workspaceService.update(ws.id, { name: 'Renamed WS' }, db);
    expect(renamed.name).toBe('Renamed WS');
    expect(renamed.slug).toBe(ws.slug);

    const cleared = await workspaceService.update(ws.id, { description: null, timezone: null }, db);
    expect(cleared.description).toBeNull();
    expect(cleared.timezone).toBeNull();

    await expect(workspaceService.update('nonexistent-id', { name: 'X' }, db)).rejects.toThrow('Workspace not found');
  });

  it('setDefault leaves exactly one default workspace', async () => {
    const ws = await mkWorkspace('New Default');
    await workspaceService.setDefault(ws.id, db);

    const defaults = await db.workspace.findMany({ where: { isDefault: true, deletedAt: null } });
    expect(defaults.length).toBe(1);
    expect(defaults[0]!.id).toBe(ws.id);

    if (originalDefaultId) await workspaceService.setDefault(originalDefaultId, db);
  });

  it('purge deletes the full Restrict-FK menagerie and preserves audit rows with null workspaceId', async () => {
    const ws = await mkWorkspace('Purge Me');
    const dept = await db.department.create({ data: { workspaceId: ws.id, name: 'PurgeDept' } });
    const user = await mkUser('purge-emp@test.local');
    const membership = await db.workspaceMembership.create({
      data: { userId: user.id, workspaceId: ws.id, status: 'ACTIVE' },
    });
    const emp = await mkEmployee(ws.id, dept.id, 'purge-emp@test.local', {
      userId: user.id, membershipId: membership.id,
    });
    const emp2 = await mkEmployee(ws.id, dept.id, 'purge-emp2@test.local');

    // Every model that blocks employee/workspace deletion via Restrict FKs,
    // plus the no-FK orphan tables reached only through parent cascades.
    const leaveType = await db.leaveType.upsert({
      where: { code: `${RUN}-AL` },
      update: {},
      create: { code: `${RUN}-AL`, name: `${RUN} Annual` },
    });
    const run = await db.payrollRun.create({
      data: { workspaceId: ws.id, period: '2026-06', runDate: new Date() },
    });
    await db.payrollItem.create({ data: { payrollRunId: run.id, employeeId: emp.id } });
    await db.salaryRevision.create({
      data: { workspaceId: ws.id, employeeId: emp.id, salary: 120000, effectiveDate: new Date() },
    });
    await db.leaveEncashment.create({
      data: { workspaceId: ws.id, employeeId: emp.id, leaveTypeId: leaveType.id, days: 2, ratePerDay: 500, amount: 1000 },
    });
    await db.disciplinaryCase.create({
      data: { workspaceId: ws.id, caseId: `${RUN}-DC1`, employeeId: emp.id, type: 'warning', reportedDate: new Date() },
    });
    await db.leaveLedgerEntry.create({
      data: { workspaceId: ws.id, employeeId: emp.id, leaveTypeId: leaveType.id, entryType: 'ACCRUAL', days: 1, year: 2026 },
    });
    await db.employeeCompensation.create({
      data: { workspaceId: ws.id, employeeId: emp.id, baseSalary: 100000, effectiveFrom: new Date() },
    });
    const award = await db.award.create({
      data: { workspaceId: ws.id, name: `${RUN} Award`, description: 'test' },
    });
    await db.awardNomination.create({
      data: { awardId: award.id, nomineeId: emp.id, nominatedById: emp2.id },
    });
    const reward = await db.rewardItem.create({
      data: { workspaceId: ws.id, name: `${RUN} Reward`, pointsCost: 10 },
    });
    await db.rewardRedemption.create({
      data: { workspaceId: ws.id, employeeId: emp.id, rewardItemId: reward.id, pointsSpent: 10 },
    });
    const assetCat = await db.assetCategory.upsert({
      where: { code: `${RUN}-CAT` },
      update: {},
      create: { code: `${RUN}-CAT`, name: `${RUN} Category` },
    });
    const asset = await db.asset.create({
      data: { workspaceId: ws.id, tag: `${RUN}-A1`, name: 'Laptop', categoryId: assetCat.id },
    });
    await db.assetHistory.create({ data: { workspaceId: ws.id, assetId: asset.id, action: 'assigned' } });
    const announcement = await db.announcement.create({
      data: { workspaceId: ws.id, title: 'Bye', body: 'closing' },
    });
    await db.announcementView.create({
      data: { workspaceId: ws.id, announcementId: announcement.id, userId: user.id },
    });
    const audit = await db.auditLog.create({
      data: { workspaceId: ws.id, actorName: 'Test', action: 'Update', resource: 'Workspace', summary: `${RUN} audit row` },
    });

    const result = await workspaceService.remove(ws.id, { mode: 'purge' }, db);
    expect(result.mode).toBe('purge');

    expect(await db.workspace.findUnique({ where: { id: ws.id } })).toBeNull();
    expect(await db.employee.count({ where: { workspaceId: ws.id } })).toBe(0);
    expect(await db.assetHistory.count({ where: { workspaceId: ws.id } })).toBe(0);
    expect(await db.announcementView.count({ where: { workspaceId: ws.id } })).toBe(0);
    expect(await db.awardNomination.count({ where: { awardId: award.id } })).toBe(0);
    expect(await db.rewardRedemption.count({ where: { rewardItemId: reward.id } })).toBe(0);
    // Audit history survives, detached from the dead workspace.
    const survivingAudit = await db.auditLog.findUnique({ where: { id: audit.id } });
    expect(survivingAudit).not.toBeNull();
    expect(survivingAudit!.workspaceId).toBeNull();

    await db.auditLog.delete({ where: { id: audit.id } }).catch(() => null);
    await db.leaveType.delete({ where: { id: leaveType.id } }).catch(() => null);
    await db.assetCategory.delete({ where: { id: assetCat.id } }).catch(() => null);
  });

  it('purging the default workspace promotes the oldest survivor', async () => {
    const ws = await mkWorkspace('Default Purge');
    await workspaceService.setDefault(ws.id, db);

    const result = await workspaceService.remove(ws.id, { mode: 'purge' }, db);
    expect(result.defaultTransferredTo).toBeDefined();

    const defaults = await db.workspace.findMany({ where: { isDefault: true, deletedAt: null } });
    expect(defaults.length).toBe(1);

    if (originalDefaultId) await workspaceService.setDefault(originalDefaultId, db);
  });

  it('migrate re-homes data, merges departments and memberships, suffixes collisions, transfers default', async () => {
    const source = await mkWorkspace('Migrate Source');
    const target = await mkWorkspace('Migrate Target');

    // Same-named department in both → merge; unique source dept → move.
    const srcShared = await db.department.create({ data: { workspaceId: source.id, name: 'Shared' } });
    const srcOnly = await db.department.create({ data: { workspaceId: source.id, name: 'SourceOnly' } });
    const tgtShared = await db.department.create({ data: { workspaceId: target.id, name: 'Shared' } });

    // User with membership in BOTH workspaces (merge case) + source-only user.
    const bothUser = await mkUser('mig-both@test.local');
    const soloUser = await mkUser('mig-solo@test.local');
    const bothSrcMembership = await db.workspaceMembership.create({
      data: { userId: bothUser.id, workspaceId: source.id, status: 'ACTIVE', isDefault: true },
    });
    const bothTgtMembership = await db.workspaceMembership.create({
      data: { userId: bothUser.id, workspaceId: target.id, status: 'ACTIVE' },
    });
    await db.workspaceMembership.create({
      data: { userId: soloUser.id, workspaceId: source.id, status: 'ACTIVE' },
    });

    const emp = await mkEmployee(source.id, srcShared.id, 'mig-emp@test.local', {
      userId: bothUser.id, membershipId: bothSrcMembership.id,
    });

    // departmentIds policy array pointing at the merged department.
    const leavePolicy = await db.leavePolicy.create({
      data: {
        workspaceId: source.id,
        name: `${RUN} Policy`,
        leaveTypeId: (await db.leaveType.upsert({
          where: { code: `${RUN}-ML` },
          update: {},
          create: { code: `${RUN}-ML`, name: `${RUN} Migrate Leave` },
        })).id,
        departmentIds: [srcShared.id],
      },
    });

    // Name collisions: Office and Channel exist in both workspaces.
    await db.office.create({ data: { workspaceId: source.id, name: 'HQ' } });
    await db.office.create({ data: { workspaceId: target.id, name: 'HQ' } });
    await db.channel.create({ data: { workspaceId: source.id, name: 'general' } });
    await db.channel.create({ data: { workspaceId: target.id, name: 'general' } });

    // No-FK orphan + audit history follow the data.
    const assetCat = await db.assetCategory.upsert({
      where: { code: `${RUN}-MCAT` },
      update: {},
      create: { code: `${RUN}-MCAT`, name: `${RUN} MCategory` },
    });
    const asset = await db.asset.create({
      data: { workspaceId: source.id, tag: `${RUN}-MA1`, name: 'Monitor', categoryId: assetCat.id },
    });
    await db.assetHistory.create({ data: { workspaceId: source.id, assetId: asset.id, action: 'assigned' } });
    const audit = await db.auditLog.create({
      data: { workspaceId: source.id, actorName: 'Test', action: 'Update', resource: 'Workspace', summary: `${RUN} migrate audit` },
    });

    // Source is default → default must transfer to target.
    await workspaceService.setDefault(source.id, db);

    const result = await workspaceService.remove(
      source.id,
      { mode: 'migrate', targetWorkspaceId: target.id },
      db,
    );
    expect(result.mode).toBe('migrate');
    expect(result.defaultTransferredTo).toBe(target.id);

    // Source gone; employee re-homed into the MERGED target department.
    expect(await db.workspace.findUnique({ where: { id: source.id } })).toBeNull();
    const movedEmp = await db.employee.findUnique({ where: { id: emp.id } });
    expect(movedEmp!.workspaceId).toBe(target.id);
    expect(movedEmp!.departmentId).toBe(tgtShared.id);
    expect(movedEmp!.membershipId).toBe(bothTgtMembership.id);
    expect(await db.department.findUnique({ where: { id: srcShared.id } })).toBeNull();
    expect((await db.department.findUnique({ where: { id: srcOnly.id } }))!.workspaceId).toBe(target.id);

    // Policy array rewritten to the merged department id.
    const movedPolicy = await db.leavePolicy.findUnique({ where: { id: leavePolicy.id } });
    expect(movedPolicy!.workspaceId).toBe(target.id);
    expect(movedPolicy!.departmentIds).toEqual([tgtShared.id]);

    // Membership merge: both-user has exactly one target membership (the
    // original target one, now default); solo user's membership moved.
    const bothMemberships = await db.workspaceMembership.findMany({ where: { userId: bothUser.id } });
    expect(bothMemberships.length).toBe(1);
    expect(bothMemberships[0]!.id).toBe(bothTgtMembership.id);
    expect(bothMemberships[0]!.isDefault).toBe(true);
    const soloMemberships = await db.workspaceMembership.findMany({ where: { userId: soloUser.id } });
    expect(soloMemberships.length).toBe(1);
    expect(soloMemberships[0]!.workspaceId).toBe(target.id);

    // Collisions suffixed with the source slug; non-colliding key untouched.
    const offices = await db.office.findMany({ where: { workspaceId: target.id }, select: { name: true } });
    expect(offices.map((o) => o.name).sort()).toEqual(['HQ', `HQ — ${source.slug}`].sort());
    const channels = await db.channel.findMany({ where: { workspaceId: target.id }, select: { name: true } });
    expect(channels.map((c) => c.name).sort()).toEqual(['general', `general — ${source.slug}`].sort());

    // No-FK orphan and audit rows re-homed.
    expect((await db.assetHistory.findFirst({ where: { assetId: asset.id } }))!.workspaceId).toBe(target.id);
    expect((await db.auditLog.findUnique({ where: { id: audit.id } }))!.workspaceId).toBe(target.id);

    // Permission caches for both sides dropped.
    expect(await db.effectivePermissionCache.count({ where: { workspaceId: target.id } })).toBe(0);

    if (originalDefaultId) await workspaceService.setDefault(originalDefaultId, db);
    await db.auditLog.delete({ where: { id: audit.id } }).catch(() => null);
    await db.leaveType.deleteMany({ where: { code: `${RUN}-ML` } }).catch(() => null);
    await db.assetCategory.delete({ where: { id: assetCat.id } }).catch(() => null);
  });

  it('migrate with employee conflicts throws 409 with the conflict list and mutates nothing', async () => {
    const source = await mkWorkspace('Conflict Source');
    const target = await mkWorkspace('Conflict Target');
    const srcDept = await db.department.create({ data: { workspaceId: source.id, name: 'CS' } });
    const tgtDept = await db.department.create({ data: { workspaceId: target.id, name: 'CT' } });

    // Same email on both sides — including a SOFT-DELETED target row, which
    // still occupies the DB unique.
    await mkEmployee(source.id, srcDept.id, 'conflict@test.local');
    const tgtEmp = await mkEmployee(target.id, tgtDept.id, 'conflict@test.local');
    await db.employee.update({ where: { id: tgtEmp.id }, data: { deletedAt: new Date() } });

    const before = await db.employee.count({ where: { workspaceId: source.id } });

    let thrown: (Error & { statusCode?: number; conflicts?: EmployeeConflict[] }) | null = null;
    try {
      await workspaceService.remove(source.id, { mode: 'migrate', targetWorkspaceId: target.id }, db);
    } catch (err) {
      thrown = err as typeof thrown;
    }
    expect(thrown).not.toBeNull();
    expect(thrown!.statusCode).toBe(409);
    expect(thrown!.conflicts!.length).toBe(1);
    expect(thrown!.conflicts![0]!.field).toBe('email');

    // Zero mutations: source untouched, workspace still alive.
    expect(await db.employee.count({ where: { workspaceId: source.id } })).toBe(before);
    expect(await db.workspace.findUnique({ where: { id: source.id } })).not.toBeNull();
  });

  it('getDeleteImpact reports counts, default flag, and target conflicts', async () => {
    const source = await mkWorkspace('Impact Source');
    const target = await mkWorkspace('Impact Target');
    const srcDept = await db.department.create({ data: { workspaceId: source.id, name: 'Shared' } });
    await db.department.create({ data: { workspaceId: target.id, name: 'Shared' } });
    await mkEmployee(source.id, srcDept.id, 'impact-a@test.local');
    const tgtDept = await db.department.create({ data: { workspaceId: target.id, name: 'TgtOnly' } });
    await mkEmployee(target.id, tgtDept.id, 'impact-a@test.local');

    const impact = await workspaceService.getDeleteImpact(source.id, target.id, db);
    expect(impact.workspace.id).toBe(source.id);
    expect(impact.isLastWorkspace).toBe(false);
    expect(impact.counts.employees).toBe(1);
    expect(impact.counts.departments).toBe(1);
    expect(impact.migrate!.conflicts.length).toBe(1);
    expect(impact.migrate!.mergeableDepartments).toEqual(['Shared']);

    await expect(workspaceService.getDeleteImpact(source.id, source.id, db)).rejects.toThrow(
      'Target workspace cannot be the workspace being deleted',
    );
  });

  it('deleting a sole-membership user’s workspace leaves login failing gracefully (401 path, not a crash)', async () => {
    const ws = await mkWorkspace('Auth Resilience');
    const dept = await db.department.create({ data: { workspaceId: ws.id, name: 'AR' } });
    const passwordHash = await bcrypt.hash('secret1234', 10);
    const user = await mkUser('auth-res@test.local', passwordHash);
    const membership = await db.workspaceMembership.create({
      data: { userId: user.id, workspaceId: ws.id, status: 'ACTIVE', isDefault: true },
    });
    await mkEmployee(ws.id, dept.id, 'auth-res@test.local', { userId: user.id, membershipId: membership.id });

    await workspaceService.remove(ws.id, { mode: 'purge' }, db);

    // Membership cascaded away with the workspace; login must reject with the
    // no-membership message (mapped to 401 by authController), not crash.
    expect(await db.workspaceMembership.count({ where: { userId: user.id } })).toBe(0);
    await expect(
      authService.login({ email: user.email, password: 'secret1234' }, db, 'test-tenant'),
    ).rejects.toThrow(/workspace membership/i);
  });
});
