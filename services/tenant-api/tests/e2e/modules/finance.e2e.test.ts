/**
 * A custom Finance role: company-wide payroll, expenses, encashment and benefits,
 * with no settings, no delete and only its own attendance, leave and overtime.
 */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, db, day, type World } from '../harness';
import { idOf, rowsOf } from '../crud';

const perm = (module: string, action: string, scope: string) => ({ module, action, scope, fields: { mode: 'all', list: [] } });

let w: World;
beforeAll(async () => {
  w = await setupWorld('finance');
  const money = ['payroll', 'expense', 'leave-encashment', 'benefits'].flatMap((m) =>
    ['view', 'create', 'edit', 'approve', 'export'].map((a) => perm(m, a, 'all')));
  const role = await w.owner.api.post('/api/roles', {
    name: w.uniq('Finance'),
    permissions: [
      ...money,
      perm('employee', 'view', 'all'),
      perm('dashboard', 'view', 'own'),
      perm('attendance', 'view', 'own'),
      perm('overtime', 'view', 'own'),
      perm('overtime', 'create', 'own'),
    ],
  });
  expect(role.status, JSON.stringify(role.body)).toBeLessThan(300);
  await db.roleAssignment.deleteMany({ where: { userId: w.noperm.userId } });
  const assigned = await w.owner.api.post(`/api/roles/${idOf(role)}/assign`, { userId: w.noperm.userId });
  expect(assigned.status, JSON.stringify(assigned.body)).toBeLessThan(300);
});

describe('Finance role', () => {
  it('has no settings, hiring or audit access', async () => {
    for (const path of ['/api/roles', '/api/audit-logs', '/api/jobs']) {
      expect((await w.noperm.api.get(path)).status, path).toBe(403);
    }
    expect((await w.noperm.api.patch(`/api/employees/${w.employee.employeeId}`, { phone: '1' })).status).toBe(403);
  });

  it('its dashboard counts what it may decide, and shows pay despite an own-scope dashboard', async () => {
    const before = (await w.noperm.api.get('/api/dashboard/summary')).body.data;
    const categoryId = idOf(await w.owner.api.post('/api/expenses/categories', { code: `T${w.run}`.slice(0, 30), name: w.uniq('Travel') }));
    const claim = await w.employee.api.post('/api/expenses', { categoryId, amount: 12, date: day(-1), merchant: 'Cab' });
    expect(claim.status, JSON.stringify(claim.body)).toBeLessThan(300);
    await w.employee.api.post('/api/overtime', { date: day(-1), hours: 1, reason: 'Release' });
    const after = (await w.noperm.api.get('/api/dashboard/summary')).body.data;
    expect(after.approvals.expense).toBe(before.approvals.expense + 1);
    expect(after.approvals.overtime).toBe(0);

    expect((await w.noperm.api.post('/api/payroll', { period: 'Finance 2027-08' })).status).toBeLessThan(300);
    expect((await w.noperm.api.get('/api/dashboard/summary')).body.data.payroll).not.toBeNull();
    expect((await w.employee.api.get('/api/dashboard/summary')).body.data.payroll).toBeNull();
  });

  it('exporting attendance wider than your own needs the export right', async () => {
    expect((await w.noperm.api.get('/api/attendance/export')).status).toBe(200);
    expect((await w.manager.api.get('/api/attendance/export')).status).toBe(403);
  });

  it('a period holds one run of each type, and a deleted draft frees it', async () => {
    const first = await w.noperm.api.post('/api/payroll', { period: 'September 2027' });
    expect(first.status).toBeLessThan(300);
    const again = await w.noperm.api.post('/api/payroll', { period: 'september 2027' });
    expect(again.status).toBe(409);
    expect(again.body.message).toBe('A monthly run for September 2027 already exists');
    expect((await w.noperm.api.del(`/api/payroll/${idOf(first)}`)).status).toBe(403);
    expect((await w.owner.api.del(`/api/payroll/${idOf(first)}`)).status).toBeLessThan(300);
    const reused = await w.noperm.api.post('/api/payroll', { period: 'September 2027' });
    expect(reused.status, JSON.stringify(reused.body)).toBeLessThan(300);
    expect(reused.body.data.status).toBe('draft');
  });

  it('tax brackets must join up', async () => {
    const id = idOf(await w.noperm.api.post('/api/tax-schemes', { name: w.uniq('Finance tax') }));
    const put = (brackets: unknown[]) => w.noperm.api.put(`/api/tax-schemes/${id}/brackets`, { brackets });
    const gap = await put([{ lowerBound: 0, upperBound: 100, ratePercent: 0 }, { lowerBound: 200, ratePercent: 10 }]);
    const overlap = await put([{ lowerBound: 0, upperBound: 300, ratePercent: 0 }, { lowerBound: 200, ratePercent: 10 }]);
    const openMiddle = await put([{ lowerBound: 0, ratePercent: 0 }, { lowerBound: 200, ratePercent: 10 }]);
    for (const r of [gap, overlap, openMiddle]) {
      expect(r.status).toBe(400);
      expect(r.body.message).toBe('Each bracket must start where the one before it ends');
    }
    expect((await put([{ lowerBound: 0, upperBound: 200, ratePercent: 0 }, { lowerBound: 200, ratePercent: 10 }])).status).toBe(200);
  });

  it('enrolling someone again keeps their dependents unless new ones are given', async () => {
    const plan = idOf(await w.noperm.api.post('/api/benefits', { name: w.uniq('Vision'), type: 'VISION', premium: 10 }));
    const enrol = (extra: object) =>
      w.noperm.api.post('/api/benefit-enrollments', { benefitPlanId: plan, employeeId: w.peer.employeeId, ...extra });
    await enrol({ effectiveDate: day(1), dependents: 2 });
    expect((await enrol({ effectiveDate: day(5) })).body.data.dependents).toBe(2);
    expect((await enrol({ effectiveDate: day(5), dependents: 0 })).body.data.dependents).toBe(0);
    const active = rowsOf(await w.noperm.api.get('/api/benefit-enrollments?limit=200'))
      .filter((e: any) => e.employeeId === w.peer.employeeId && String(e.status).toUpperCase() === 'ACTIVE');
    expect(active).toHaveLength(1);
  });
});
