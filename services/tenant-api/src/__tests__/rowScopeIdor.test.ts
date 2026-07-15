import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { PrismaClient } from '@prisma/tenant-client';
import { leaveService, type LeaveViewer } from '../services/leaveService';
import { attendanceService, type AttendanceViewer } from '../services/attendanceService';
import { expenseService, type ExpenseViewer } from '../services/expenseService';
import { overtimeService, type OvertimeViewer } from '../services/overtimeService';
import { leaveEncashmentService, type EncashmentViewer } from '../services/leaveEncashmentService';

/* Regression test for the row-scope IDOR (audit C-1 / H-5).
 *
 * The bug: list() applied the viewer's ownership filter to `where.employeeId`,
 * then overwrote that same key with the caller-supplied `?employeeId=` filter.
 * An `own`-scoped employee could therefore read any colleague's records.
 * getById() only checked the `own` scope, so a `team`-scoped manager could read
 * any row in the workspace by id.
 *
 * These tests assert the attack fails AND that legitimate access still works —
 * a fix that simply returned nothing would also "pass" the first half.
 */

const RUN = `idor-${Date.now()}`;

describe('row-scope IDOR', () => {
  let db: PrismaClient;
  let workspaceId: string;
  let attackerId: string;   // scope: own — must never see the victim
  let victimId: string;
  let managerId: string;    // scope: team — victim does NOT report to them
  let reportId: string;     // reports to managerId — manager MAY see this one
  let leaveTypeId: string;
  let categoryId: string;

  // Ids of the victim's rows, one per module.
  const victimRow: Record<string, string> = {};
  const reportRow: Record<string, string> = {};

  async function mkEmployee(tag: string, managerOf?: string) {
    const e = await db.employee.create({
      data: {
        workspaceId,
        departmentId: deptId,
        email: `${RUN}-${tag}@test.local`,
        firstName: 'Test',
        lastName: tag,
        phone: '+92 300 0000000',
        jobTitle: 'Tester',
        location: 'Karachi',
        startDate: new Date('2026-01-01'),
        salary: 100000,
        ...(managerOf ? { managerId: managerOf } : {}),
      },
    });
    return e.id;
  }

  let deptId: string;

  beforeAll(async () => {
    db = new PrismaClient({
      datasources: {
        db: {
          url: process.env.DATABASE_URL || 'postgresql://postgres:localdb1234@localhost:5432/orbitahr_tenant_dev',
        },
      },
    });

    const ws = await db.workspace.create({ data: { name: 'IDOR WS', slug: `${RUN}-ws` } });
    workspaceId = ws.id;
    const dept = await db.department.create({ data: { workspaceId, name: 'IDOR Dept' } });
    deptId = dept.id;

    attackerId = await mkEmployee('attacker');
    victimId = await mkEmployee('victim');
    managerId = await mkEmployee('manager');
    reportId = await mkEmployee('report', managerId);

    const lt = await db.leaveType.create({ data: { code: `${RUN}-LT`, name: `${RUN} Leave` } });
    leaveTypeId = lt.id;
    const cat = await db.expenseCategory.create({ data: { code: `${RUN}-EC`, name: `${RUN} Expense` } });
    categoryId = cat.id;

    // One private row per module, for the victim and for the manager's report.
    for (const [key, empId] of [['victim', victimId], ['report', reportId]] as const) {
      const target = key === 'victim' ? victimRow : reportRow;

      target.leave = (await db.leaveRequest.create({
        data: {
          workspaceId, employeeId: empId, leaveTypeId,
          startDate: new Date('2026-03-01'), endDate: new Date('2026-03-02'),
          days: 2, reason: 'SENSITIVE: private medical reason',
        },
      })).id;

      target.attendance = (await db.attendance.create({
        data: { workspaceId, employeeId: empId, date: new Date('2026-03-01') },
      })).id;

      target.expense = (await db.expense.create({
        data: {
          workspaceId, employeeId: empId, categoryId,
          date: new Date('2026-03-01'), amount: 5000, description: 'SENSITIVE',
        },
      })).id;

      target.overtime = (await db.overtime.create({
        data: { workspaceId, employeeId: empId, date: new Date('2026-03-01'), hours: 3 },
      })).id;

      target.encashment = (await db.leaveEncashment.create({
        data: {
          workspaceId, employeeId: empId, leaveTypeId,
          days: 1, ratePerDay: 1000, amount: 1000,
        },
      })).id;
    }
  });

  afterAll(async () => {
    // Children first — several models Restrict onto Employee.
    await db.leaveEncashment.deleteMany({ where: { workspaceId } });
    await db.overtime.deleteMany({ where: { workspaceId } });
    await db.expense.deleteMany({ where: { workspaceId } });
    await db.attendance.deleteMany({ where: { workspaceId } });
    await db.leaveRequest.deleteMany({ where: { workspaceId } });
    await db.employee.deleteMany({ where: { workspaceId } });
    await db.department.deleteMany({ where: { workspaceId } });
    await db.workspace.delete({ where: { id: workspaceId } }).catch(() => null);
    await db.leaveType.delete({ where: { id: leaveTypeId } }).catch(() => null);
    await db.expenseCategory.delete({ where: { id: categoryId } }).catch(() => null);
    await db.$disconnect();
  });

  const ownViewer = (): LeaveViewer & AttendanceViewer & ExpenseViewer & OvertimeViewer & EncashmentViewer =>
    ({ employeeId: attackerId, departmentId: deptId, scope: 'own' }) as any;
  const teamViewer = () =>
    ({ employeeId: managerId, departmentId: deptId, scope: 'team' }) as any;
  const allViewer = () =>
    ({ employeeId: attackerId, departmentId: deptId, scope: 'all' }) as any;

  /* ── The attack: own-scoped user passes ?employeeId=<victim> ───────── */

  it('own-scoped viewer cannot read the victim via ?employeeId= (list)', async () => {
    const leave = await leaveService.list({ employeeId: victimId }, ownViewer(), workspaceId, db);
    expect(leave.items.length).toBe(0);

    const attendance = await attendanceService.list({ employeeId: victimId }, ownViewer(), workspaceId, db);
    expect(attendance.rows.length).toBe(0);

    const expenses = await expenseService.list({ employeeId: victimId }, ownViewer(), workspaceId, db);
    expect(expenses.length).toBe(0);

    const overtime = await overtimeService.list({ employeeId: victimId }, ownViewer(), workspaceId, db);
    expect(overtime.length).toBe(0);

    const encashment = await leaveEncashmentService.list({ employeeId: victimId }, ownViewer(), workspaceId, db);
    expect(encashment.length).toBe(0);
  });

  it('own-scoped viewer cannot read the victim by id (getById)', async () => {
    expect(await leaveService.getById(victimRow.leave!, ownViewer(), workspaceId, db)).toBeNull();
    expect(await attendanceService.getById(victimRow.attendance!, ownViewer(), workspaceId, db)).toBeNull();
    expect(await expenseService.getById(victimRow.expense!, ownViewer(), workspaceId, db)).toBeNull();
    expect(await overtimeService.getById(victimRow.overtime!, ownViewer(), workspaceId, db)).toBeNull();
    expect(await leaveEncashmentService.getById(victimRow.encashment!, ownViewer(), workspaceId, db)).toBeNull();
  });

  /* ── H-5: team scope must bound getById, not just own ──────────────── */

  it('team-scoped manager cannot read a non-report by id, but can read their report', async () => {
    // The victim does not report to this manager.
    expect(await leaveService.getById(victimRow.leave!, teamViewer(), workspaceId, db)).toBeNull();
    expect(await attendanceService.getById(victimRow.attendance!, teamViewer(), workspaceId, db)).toBeNull();
    expect(await expenseService.getById(victimRow.expense!, teamViewer(), workspaceId, db)).toBeNull();
    expect(await overtimeService.getById(victimRow.overtime!, teamViewer(), workspaceId, db)).toBeNull();
    expect(await leaveEncashmentService.getById(victimRow.encashment!, teamViewer(), workspaceId, db)).toBeNull();

    // …but their own direct report is still visible.
    expect(await leaveService.getById(reportRow.leave!, teamViewer(), workspaceId, db)).not.toBeNull();
    expect(await expenseService.getById(reportRow.expense!, teamViewer(), workspaceId, db)).not.toBeNull();
  });

  /* ── The fix must not break legitimate access ──────────────────────── */

  it('own-scoped viewer still sees their own rows', async () => {
    const mine = await db.leaveRequest.create({
      data: {
        workspaceId, employeeId: attackerId, leaveTypeId,
        startDate: new Date('2026-04-01'), endDate: new Date('2026-04-01'), days: 1,
      },
    });
    const list = await leaveService.list({}, ownViewer(), workspaceId, db);
    expect(list.items.some((r) => r.id === mine.id)).toBe(true);
    expect(await leaveService.getById(mine.id, ownViewer(), workspaceId, db)).not.toBeNull();
  });

  it('team-scoped manager still sees their report in list', async () => {
    const list = await leaveService.list({}, teamViewer(), workspaceId, db);
    expect(list.items.some((r) => r.id === reportRow.leave)).toBe(true);
    expect(list.items.some((r) => r.id === victimRow.leave)).toBe(false);
  });

  it('all-scoped viewer (HR/admin) can still filter to any employee', async () => {
    const list = await leaveService.list({ employeeId: victimId }, allViewer(), workspaceId, db);
    expect(list.items.length).toBe(1);
    expect(list.items[0]!.id).toBe(victimRow.leave);
    expect(await leaveService.getById(victimRow.leave!, allViewer(), workspaceId, db)).not.toBeNull();
  });
});
