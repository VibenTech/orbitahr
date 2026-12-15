/**
 * A custom Director role: sees and decides for one department. Company reports
 * must stop at that department too, money included.
 */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, db, day, data, grant, type World } from '../harness';
import { idOf, rowsOf } from '../crud';

let w: World;
/** Sales: the director and `peer`. Everyone else is in other departments. */
let director: World['noperm'];
let cycleId: string;

const pay = async (employeeId: string, annual: number) => {
  await db.employeeCompensation.create({ data: { workspaceId: w.wsA, employeeId, baseSalary: (annual * 100) / 12, payFrequency: 'MONTHLY', effectiveFrom: new Date('2024-01-01') } as any });
};

beforeAll(async () => {
  w = await setupWorld('dir');
  director = w.noperm;
  await grant(w.noAccessRoleId, [
    ...['analytics', 'workforce', 'performance', 'employee', 'document'].map((module) => ({ module, action: 'view', scope: 'department' })),
    ...['performance', 'overtime', 'expense'].map((module) => ({ module, action: 'approve', scope: 'department' })),
    { module: 'workforce', action: 'create', scope: 'department' },
    { module: 'performance', action: 'view', scope: 'department' },
  ]);
  await db.employee.update({ where: { id: w.peer.employeeId }, data: { managerId: director.employeeId } });
  await pay(w.peer.employeeId, 60_000);
  await pay(w.employee.employeeId, 120_000);
  await db.payrollRun.create({
    data: {
      workspaceId: w.wsA, period: 'Test run', status: 'PAID', runDate: new Date(),
      employeeCount: 2, grossTotal: 1_500_000, netTotal: 1_500_000,
      items: { create: [
        { employeeId: w.peer.employeeId, grossPay: 500_000, netPay: 500_000 },
        { employeeId: w.employee.employeeId, grossPay: 1_000_000, netPay: 1_000_000 },
      ] },
    },
  });
  for (const [departmentId, openings] of [[w.dept.sales, 1], [w.dept.engineering, 4]] as const) {
    await db.job.create({ data: { workspaceId: w.wsA, departmentId, title: w.uniq('Role'), status: 'OPEN', openings, location: 'HQ', employmentType: 'FULL_TIME' } as any });
  }
  cycleId = idOf(await w.hr.api.post('/api/performance-cycles', { name: w.uniq('Cycle'), type: 'ANNUAL', startDate: day(-30), endDate: day(30) }));
});

describe('Company reports stop at the department', () => {
  it('analytics counts the department only', async () => {
    const mine = data(await director.api.get('/api/analytics/summary'));
    expect(mine.kpis.headcount.value).toBe(2);
    expect(mine.departments.map((d: any) => d.name)).toEqual(['Sales']);
    expect(mine.kpis.payrollCost.value).toBe(5000);
    expect(mine.compensation.payrollCostTrend.map((r: any) => r.net)).toEqual([5000]);
    expect(mine.recruiting.openRolesByDepartment).toEqual([{ department: 'Sales', openRoles: 1 }]);
    const all = data(await w.hr.api.get('/api/analytics/summary'));
    expect(all.kpis.headcount.value).toBe(6);
    expect(all.kpis.payrollCost.value).toBe(15000);
  });

  it('asking for another department shows nothing of it', async () => {
    const other = data(await director.api.get(`/api/analytics/summary?departmentId=${w.dept.engineering}`));
    expect(other.kpis.headcount.value).toBe(0);
    expect(other.kpis.payrollCost.value).toBe(0);
    expect(other.departments).toEqual([]);
  });

  it("HR's department filter applies to payroll cost too", async () => {
    const sales = data(await w.hr.api.get(`/api/analytics/summary?departmentId=${w.dept.sales}`));
    expect(sales.kpis.payrollCost.value).toBe(5000);
  });

  it('workforce planning covers the department only', async () => {
    const overview = data(await director.api.get('/api/workforce/overview'));
    expect(overview.currentHeadcount).toBe(2);
    expect(overview.openReqs.total).toBe(1);
    expect(overview.plannedHc).toBe(3);
    expect(overview.planAtAGlance.totalCompBudget).toBe(60000);
    for (const view of ['headcount', 'capacity', 'budget']) {
      const body = data(await director.api.get(`/api/workforce/${view}`));
      const rows = body.rows ?? body.teams ?? body;
      expect(rows.map((r: any) => r.dept ?? r.team), view).toEqual(['Sales']);
    }
    expect(data(await director.api.get('/api/workforce/forecast')).summary.startHc).toBe(2);
    expect(data(await w.hr.api.get('/api/workforce/overview')).currentHeadcount).toBe(6);
  });

  it('company-wide scenarios need a company-wide role', async () => {
    const id = idOf(await w.hr.api.post('/api/workforce', { name: w.uniq('Grow'), targetHc: 40, budget: 100 }));
    expect((await director.api.get('/api/workforce')).status).toBe(403);
    expect((await director.api.get(`/api/workforce/${id}`)).status).toBe(403);
    expect((await director.api.post('/api/workforce', { name: 'Mine' })).status).toBe(403);
    expect(rowsOf(await w.hr.api.get('/api/workforce')).map((s: any) => s.id)).toContain(id);
  });

  it('a role that hides the budget gets no money from workforce planning', async () => {
    await db.permission.updateMany({ where: { roleId: w.noAccessRoleId, module: 'workforce', action: 'VIEW' }, data: { fieldMode: 'EXCLUDE', fieldList: ['budget'] } as any });
    await db.effectivePermissionCache.deleteMany({});
    expect((await director.api.get('/api/workforce/budget')).status).toBe(403);
    const glance = data(await director.api.get('/api/workforce/overview')).planAtAGlance;
    expect(glance).not.toHaveProperty('totalCompBudget');
    expect(glance).not.toHaveProperty('costPerHc');
  });
});

describe('Signing off reviews', () => {
  const review = async (employeeId: string, reviewerId: string, status: string, type = 'PEER') =>
    idOf(await w.hr.api.post('/api/performance-reviews', { employeeId, reviewerId, cycleId, type, dueDate: day(10), status, score: 4, comments: 'Good' }));
  const complete = (api: World['hr']['api'], id: string, body: object = {}) => api.patch(`/api/performance-reviews/${id}`, { status: 'COMPLETED', ...body });

  it('closes a submitted review in the department and changes nothing else', async () => {
    const id = await review(w.peer.employeeId, w.employee.employeeId, 'SUBMITTED');
    const submittedAt = new Date('2026-01-05T10:00:00.000Z');
    await db.performanceReview.update({ where: { id }, data: { submittedAt } });
    const r = await complete(director.api, id, { score: 1, comments: 'Changed' });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const row = await db.performanceReview.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({ status: 'COMPLETED', comments: 'Good' });
    expect(Number(row.score)).toBe(4);
    expect(row.submittedAt).toEqual(submittedAt);
  });

  it('refuses drafts, other departments, their own review and their own writing', async () => {
    expect((await complete(director.api, await review(w.peer.employeeId, w.manager.employeeId, 'IN_PROGRESS'))).status).toBe(400);
    expect((await complete(director.api, await review(w.employee.employeeId, w.manager.employeeId, 'SUBMITTED'))).status).toBe(403);
    expect((await complete(director.api, await review(director.employeeId, w.hr.employeeId, 'SUBMITTED'))).status).toBe(403);
    expect((await complete(director.api, await review(w.peer.employeeId, director.employeeId, 'SUBMITTED', 'MANAGER'))).status).toBe(403);
  });

  it('needs the approve right', async () => {
    expect((await complete(w.employee.api, await review(w.peer.employeeId, w.owner.employeeId, 'SUBMITTED'))).status).toBe(403);
  });
});

describe('Who is told that a request is waiting', () => {
  const waiting = async (userId: string, title: RegExp) => {
    await new Promise((res) => setTimeout(res, 400));
    return (await db.notification.findMany({ where: { userId } })).filter((n) => title.test(n.title)).length;
  };

  it('the manager when they can decide it', async () => {
    const r = await w.peer.api.post('/api/overtime', { date: day(-1), hours: 1, reason: 'Release' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(await waiting(director.userId, /^Overtime pending/)).toBe(1);
  });

  it("whoever decides for the company when the manager's role can't", async () => {
    const { NotificationService } = await import('../../../src/services/notificationService');
    await new NotificationService().requestWaiting({
      employeeId: w.peer.employeeId, filedById: w.peer.employeeId, module: 'leave-encashment',
      title: 'Leave encashment pending your approval', summary: '1 day(s).', category: 'leave', actionUrl: '/leave-encashment',
    }, db);
    expect(await waiting(director.userId, /^Leave encashment/)).toBe(0);
    expect(await waiting(w.hr.userId, /^Leave encashment/)).toBe(1);
    expect(await waiting(w.owner.userId, /^Leave encashment/)).toBe(0);
    expect(await waiting(w.outsider.userId, /^Leave encashment/)).toBe(0);
  });
});

describe('Signature requests on shared documents', () => {
  it("shows the request only to people who may follow that signer", async () => {
    const doc = await db.document.create({
      data: {
        workspaceId: w.wsA, name: 'Remote work policy.pdf', folder: 'General', visibility: 'WORKSPACE', fileType: 'PDF', fileSize: 10,
        ownerEmployeeId: w.hr.employeeId, uploadedByEmployeeId: w.hr.employeeId,
        requireSignature: true, signatureStatus: 'AWAITING', signerEmployeeId: w.employee.employeeId, sentAt: new Date(),
      } as any,
    });
    const seenBy = async (api: World['hr']['api']) => rowsOf(await api.get('/api/documents')).find((d: any) => d.id === doc.id);
    expect(await seenBy(director.api)).toMatchObject({ requireSignature: false, signatureStatus: 'none', signerEmployeeId: null, signerName: null });
    expect(data(await director.api.get(`/api/documents/${doc.id}`)).signerEmployeeId).toBeNull();
    expect(data(await director.api.get('/api/documents/stats')).pendingReview).toBe(0);
    for (const api of [w.employee.api, w.hr.api]) expect((await seenBy(api)).signatureStatus).toBe('awaiting');
    await db.document.update({ where: { id: doc.id }, data: { signerEmployeeId: w.peer.employeeId } });
    expect((await seenBy(director.api)).signatureStatus).toBe('awaiting');
  });
});
