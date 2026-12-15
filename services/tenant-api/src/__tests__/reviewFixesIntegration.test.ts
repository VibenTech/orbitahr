import { afterAll, describe, expect, it } from 'bun:test';
import { PrismaClient } from '@prisma/tenant-client';
import { SUPER_ADMIN_ROLE_NAME } from '@orbitahr/shared-types';
import { createTenantAdministrator, findTenantAdministrator, resetTenantAdministratorPassword } from '../../../platform-api/src/services/tenantAdminService';
import { leaveService } from '../services/leaveService';
import { payrollService } from '../services/payrollService';

// Opt-in: use an isolated database with tenant migrations already applied.
const databaseUrl = process.env.REVIEW_FIXES_DATABASE_URL;
const db = new PrismaClient({ datasources: { db: { url: databaseUrl || 'postgresql://unused/unused' } } });
const workspaceIds: string[] = [];
const userIds: string[] = [];
const roleIds: string[] = [];
const leaveTypeIds: string[] = [];
const run = crypto.randomUUID();

async function fixture() {
  const workspace = await db.workspace.create({ data: { name: 'Review fixes', slug: `fix-${crypto.randomUUID()}` } });
  workspaceIds.push(workspace.id);
  const department = await db.department.create({ data: { workspaceId: workspace.id, name: 'Engineering' } });
  const employee = await db.employee.create({ data: {
    workspaceId: workspace.id, departmentId: department.id, firstName: 'Test', lastName: 'Employee',
    email: '', phone: '0', jobTitle: 'Engineer', location: 'Test', startDate: new Date('2020-01-01'),
  } });
  const leaveType = await db.leaveType.create({ data: { name: `Annual ${crypto.randomUUID()}`, code: `a-${crypto.randomUUID()}` } });
  leaveTypeIds.push(leaveType.id);
  await db.leavePolicy.create({ data: { workspaceId: workspace.id, leaveTypeId: leaveType.id, name: 'Annual', accrualBasis: 'UPFRONT', accrualRate: 20, effectiveFrom: new Date('2020-01-01') } });
  const balance = await db.leaveBalance.create({ data: { workspaceId: workspace.id, employeeId: employee.id, leaveTypeId: leaveType.id, year: 2026, allocated: 20, remaining: 20 } });
  const request = () => db.leaveRequest.create({ data: { workspaceId: workspace.id, employeeId: employee.id, leaveTypeId: leaveType.id, startDate: new Date('2026-09-01'), endDate: new Date('2026-09-02'), days: 2, status: 'PENDING_HR' } });
  return { workspace, employee, balance, request };
}

describe.skipIf(!databaseUrl)('review fixes against PostgreSQL', () => {
  afterAll(async () => {
    await db.leaveLedgerEntry.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
    await db.leaveRequest.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
    await db.leaveBalance.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
    await db.leavePolicy.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
    await db.leaveType.deleteMany({ where: { id: { in: leaveTypeIds } } });
    await db.payrollRun.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
    await db.employeeCompensation.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
    await db.employee.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
    await db.department.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
    await db.user.deleteMany({ where: { id: { in: userIds } } });
    await db.role.deleteMany({ where: { id: { in: roleIds } } });
    await db.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
    await db.$disconnect();
  });

  it('consumes a request once when two approvals race', async () => {
    const f = await fixture();
    const request = await f.request();
    await Promise.all([1, 2].map(() => leaveService.update(request.id, { status: 'approved' }, f.workspace.id, null, 'all', db)));
    const balance = await db.leaveBalance.findUniqueOrThrow({ where: { id: f.balance.id } });
    expect(Number(balance.used)).toBe(2);
    expect(Number(balance.remaining)).toBe(18);
    expect(await db.leaveLedgerEntry.count({ where: { leaveRequestId: request.id, entryType: 'CONSUMPTION' } })).toBe(1);
  });

  it('does not overdraw a shared balance when two different requests race', async () => {
    const f = await fixture();
    await db.leaveBalance.update({ where: { id: f.balance.id }, data: { allocated: 3, remaining: 3 } });
    const requests = await Promise.all([f.request(), f.request()]);
    const results = await Promise.allSettled(requests.map((r) => leaveService.update(r.id, { status: 'approved' }, f.workspace.id, null, 'all', db)));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const balance = await db.leaveBalance.findUniqueOrThrow({ where: { id: f.balance.id } });
    expect(Number(balance.remaining)).toBe(1);
    expect(Number(balance.used)).toBe(2);
  });

  it('credits a cancelled request only once when cancellation races', async () => {
    const f = await fixture();
    const request = await f.request();
    await leaveService.update(request.id, { status: 'approved' }, f.workspace.id, null, 'all', db);
    await Promise.all([1, 2].map(() => leaveService.cancel(request.id, false, f.workspace.id, db)));
    const balance = await db.leaveBalance.findUniqueOrThrow({ where: { id: f.balance.id } });
    expect(Number(balance.used)).toBe(0);
    expect(Number(balance.remaining)).toBe(20);
    expect(await db.leaveLedgerEntry.count({ where: { leaveRequestId: request.id, entryType: 'REVERSAL' } })).toBe(1);
  });

  it('rolls back an auto-approved submission when its balance cannot be debited', async () => {
    const f = await fixture();
    await db.leavePolicy.updateMany({ where: { workspaceId: f.workspace.id }, data: { requiresApproval: false } });
    await db.leaveBalance.update({ where: { id: f.balance.id }, data: { allocated: 0, remaining: 0 } });
    const leaveTypeId = f.balance.leaveTypeId;
    await expect(leaveService.create({ leaveTypeId, startDate: '2026-09-01', endDate: '2026-09-02' }, f.employee.id, f.workspace.id, db)).rejects.toThrow(/insufficient leave balance/i);
    expect(await db.leaveRequest.count({ where: { workspaceId: f.workspace.id } })).toBe(0);
    expect(await db.leaveLedgerEntry.count({ where: { workspaceId: f.workspace.id } })).toBe(0);
  });

  it('restores a bulk-deleted approved request as cancelled with its balance refunded', async () => {
    const f = await fixture();
    const request = await f.request();
    await leaveService.update(request.id, { status: 'approved' }, f.workspace.id, null, 'all', db);
    expect(await leaveService.bulkAction([request.id], 'delete', f.workspace.id, db)).toBe(1);
    await leaveService.bulkAction([request.id], 'restore', f.workspace.id, db);
    const restored = await db.leaveRequest.findUniqueOrThrow({ where: { id: request.id } });
    expect(restored.deletedAt).toBeNull();
    expect(restored.status).toBe('CANCELLED');
    const balance = await db.leaveBalance.findUniqueOrThrow({ where: { id: f.balance.id } });
    expect(Number(balance.remaining)).toBe(20);
  });

  it('pays historical compensation before a future raise and the new rate on its effective date', async () => {
    const f = await fixture();
    await db.employeeCompensation.create({ data: { workspaceId: f.workspace.id, employeeId: f.employee.id, baseSalary: 100000, effectiveFrom: new Date('2026-01-01'), effectiveTo: new Date('2026-10-01') } });
    await db.employeeCompensation.create({ data: { workspaceId: f.workspace.id, employeeId: f.employee.id, baseSalary: 200000, effectiveFrom: new Date('2026-10-01') } });
    for (const [date, expected] of [['2026-09-30', 1000], ['2026-10-01', 2000]] as const) {
      const payroll = await payrollService.create({ period: date, runDate: date }, f.workspace.id, db);
      const result = await payrollService.generate(payroll.id, f.workspace.id, db);
      expect(result.grossTotal).toBe(expected);
      expect(result.items[0]?.grossPay).toBe(expected);
    }
  });

  it('creates a usable administrator identity and resets only that designated user', async () => {
    const f = await fixture();
    const role = await db.role.create({ data: { name: SUPER_ADMIN_ROLE_NAME, isSystem: true } });
    roleIds.push(role.id);
    const unrelated = await db.user.create({ data: { email: `employee-${run}@example.test`, passwordHash: 'unchanged' } });
    userIds.push(unrelated.id);
    const admin = await createTenantAdministrator(db, { email: `admin-${run}@example.test`, name: 'Admin', passwordHash: 'old-hash' });
    userIds.push(admin.id);
    const selected = await findTenantAdministrator(db, admin.email);
    expect(selected?.id).toBe(admin.id);
    expect(selected?.memberships.length).toBeGreaterThan(0);
    expect(await db.roleAssignment.count({ where: { userId: admin.id, roleId: role.id, workspaceId: null } })).toBe(1);
    await db.session.create({ data: { userId: admin.id, token: `token-${run}`, familyId: `family-${run}`, expiresAt: new Date('2099-01-01') } });
    await resetTenantAdministratorPassword(db, admin.id, 'new-hash');
    expect((await db.user.findUniqueOrThrow({ where: { id: admin.id } })).passwordHash).toBe('new-hash');
    expect((await db.user.findUniqueOrThrow({ where: { id: unrelated.id } })).passwordHash).toBe('unchanged');
    expect(await db.session.count({ where: { userId: admin.id } })).toBe(0);
  });
});
