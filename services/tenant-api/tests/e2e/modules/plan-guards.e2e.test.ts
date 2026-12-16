/** What the company's plan allows: modules, users, workspaces, trial and suspension. */
import { describe, it, expect, beforeAll } from 'bun:test';
import { seatsInUse } from '@orbitahr/shared-middleware';
import { RBAC_MODULE_FEATURES, planIncludesModule } from '@orbitahr/shared-types';
import { allRoutes } from '../../../../../scripts/lib/routeCatalog';
import { ALL_FEATURES, data, db, request, setupWorld, withPlan, type World } from '../harness';

let w: World;
beforeAll(async () => { w = await setupWorld('plan'); });

const newHire = (over: Record<string, unknown> = {}) => ({
  firstName: 'Seat', lastName: 'Holder', email: `${Math.random().toString(36).slice(2)}@e2e.test`, jobTitle: 'Analyst',
  phone: '+1 555 0100', location: 'HQ', departmentId: w.dept.engineering, startDate: '2024-01-08', ...over,
});

describe('Modules outside the plan', () => {
  it('every gated route refuses the Super Admin when the plan has no features', async () => {
    const wrong: string[] = [];
    let checked = 0;
    await withPlan({ features: [] }, async () => {
      for (const r of allRoutes()) {
        if (r.gate.kind !== 'permission') continue;
        const modules = r.gate.perms.map((p) => p.split(':')[0]!);
        const open = r.gate.any ? modules.some((m) => planIncludesModule(m, [])) : modules.every((m) => planIncludesModule(m, []));
        if (open) continue;
        checked++;
        const url = r.path.replace(/:[A-Za-z]+/g, '00000000-0000-4000-8000-000000000000');
        const res = await w.owner.api[r.method === 'DELETE' ? 'del' : (r.method.toLowerCase() as 'get')](url, r.method === 'GET' ? undefined : {});
        if (res.status !== 403 || res.body?.code !== 'FEATURE_NOT_IN_PLAN') wrong.push(`${r.method} ${r.path} → ${res.status}`);
      }
    });
    expect(wrong).toEqual([]);
    expect(checked).toBeGreaterThan(300);
  }, 120_000);

  it('routes open to every signed-in user follow the plan too', async () => {
    await withPlan({ features: [] }, async () => {
      expect((await w.employee.api.get('/api/pulse-surveys/mine')).body.code).toBe('FEATURE_NOT_IN_PLAN');
      expect((await w.employee.api.get('/api/offboarding/00000000-0000-4000-8000-000000000000')).body.code).toBe('FEATURE_NOT_IN_PLAN');
    });
  });

  it('one feature opens only its own module, and core pages always work', async () => {
    await withPlan({ features: ['leave'] }, async () => {
      expect((await w.employee.api.get('/api/leave')).status).toBe(200);
      expect((await w.owner.api.get('/api/payroll')).status).toBe(403);
      for (const path of ['/api/employees', '/api/departments', '/api/dashboard/summary', '/api/notifications/unread-count', '/api/settings/organization']) {
        expect({ path, status: (await w.owner.api.get(path)).status }).toEqual({ path, status: 200 });
      }
    });
  });

  it('every feature a module needs is one a plan can have', () => {
    expect(Object.values(RBAC_MODULE_FEATURES).filter((f) => !ALL_FEATURES.includes(f))).toEqual([]);
  });
});

// Every test file shares one database, so limits are set relative to the seats in use. Files run one after another.
describe('People limit', () => {
  const full = async () => ({ maxUsers: await seatsInUse(db) });

  it('refuses a new login at the limit and leaves nothing behind', async () => {
    const body = newHire({ password: 'Str0ng-Pass!' });
    await withPlan(await full(), async () => {
      const res = await w.hr.api.post('/api/employees', body);
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/places are taken/);
    });
    expect(await db.user.count({ where: { email: body.email } })).toBe(0);
    expect(await db.employee.count({ where: { email: body.email } })).toBe(0);
  });

  it('counts employees without a login, copies included', async () => {
    const before = await seatsInUse(db);
    const row = data(await w.hr.api.post('/api/employees', newHire({ createLogin: false })));
    expect(await seatsInUse(db)).toBe(before + 1);
    await withPlan(await full(), async () => {
      expect((await w.hr.api.post('/api/employees', newHire())).status).toBe(403);
      expect((await w.hr.api.post('/api/employees', newHire({ createLogin: false }))).status).toBe(403);
      expect((await w.hr.api.post(`/api/employees/${row.id}/duplicate`)).status).toBe(403);
      // People already counted can still be edited and given a password.
      expect((await w.hr.api.patch(`/api/employees/${row.id}`, { jobTitle: 'Lead', status: 'active' })).status).toBe(200);
      expect((await w.hr.api.post(`/api/employees/${w.peer.employeeId}/set-password`, { newPassword: 'Str0ng-Pass!' })).status).toBe(200);
    });
  });

  it('someone who left frees their place, and bringing them back needs one', async () => {
    const row = data(await w.hr.api.post('/api/employees', newHire()));
    const before = await seatsInUse(db);
    const process = data(await w.hr.api.post('/api/offboarding', { userId: row.id, reason: 'RESIGNATION', lastWorkingDate: '2026-12-01' }));
    const setStatus = (status: string) => w.hr.api.patch(`/api/offboarding/${process.id}/status`, { status });
    expect((await setStatus('COMPLETED')).status).toBe(200);
    expect(await seatsInUse(db)).toBe(before - 1);
    await withPlan(await full(), async () => {
      const refused = await setStatus('CANCELLED');
      expect([refused.status, refused.body.code]).toEqual([403, 'USER_LIMIT_REACHED']);
      expect((await w.hr.api.patch(`/api/employees/${row.id}`, { status: 'active' })).status).toBe(403);
      expect((await w.hr.api.post('/api/onboarding', { userId: row.id, startDate: '2026-12-01' })).status).toBe(403);
    });
    expect((await setStatus('CANCELLED')).status).toBe(200);
    expect(await seatsInUse(db)).toBe(before);
  });

  it('two hires at once cannot share the last seat', async () => {
    const { maxUsers } = await full();
    await withPlan({ maxUsers: maxUsers + 1 }, async () => {
      const hire = () => w.hr.api.post('/api/employees', newHire({ password: 'Str0ng-Pass!' }));
      const statuses = (await Promise.all([hire(), hire()])).map((r) => r.status).sort();
      expect(statuses).toEqual([201, 403]);
    });
  });

  it('import reports the rows that did not fit', async () => {
    const { maxUsers } = await full();
    await withPlan({ maxUsers: maxUsers + 1 }, async () => {
      const rows = [1, 2].map(() => newHire({ password: 'Str0ng-Pass!' }));
      const report = data(await w.hr.api.post('/api/employees/import', { rows }));
      expect([report.created, report.failed]).toEqual([1, 1]);
      expect(report.errors[0].message).toMatch(/places are taken/);
    });
  });

  it('archiving frees the seat, and every way of restoring needs one', async () => {
    const row = data(await w.hr.api.post('/api/employees', newHire({ password: 'Str0ng-Pass!' })));
    const before = await seatsInUse(db);
    expect((await w.owner.api.del(`/api/employees/${row.id}`)).status).toBe(200);
    expect(await seatsInUse(db)).toBe(before - 1);
    await withPlan({ maxUsers: before - 1 }, async () => {
      expect((await w.owner.api.post(`/api/trash/employees/${row.id}/restore`)).status).toBe(403);
      expect((await w.owner.api.post('/api/employees/bulk', { ids: [row.id], action: 'restore' })).status).toBe(403);
      expect((await w.owner.api.patch(`/api/employees/${row.id}`, { deletedAt: null })).status).toBe(403);
    });
    await withPlan({ maxUsers: before }, async () => {
      expect((await w.owner.api.post(`/api/trash/employees/${row.id}/restore`)).status).toBe(200);
    });
  });
});

describe('Workspace limit', () => {
  it('allows workspaces up to the package, then refuses, also when two are created at once', async () => {
    const used = await db.workspace.count({ where: { deletedAt: null } });
    const create = () => w.owner.api.post('/api/workspaces', { name: w.uniq(`Branch ${Math.random()}`) });
    await withPlan({ maxWorkspaces: used + 1 }, async () => {
      const results = await Promise.all([create(), create()]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 403]);
      expect(results.find((r) => r.status === 403)!.body.message).toMatch(/package includes/);
    });
  });
});

describe('Trial and suspension', () => {
  it('an ended trial stops every request, sign-in included; a paid plan ignores the old date', async () => {
    const trialEndsAt = new Date(Date.now() - 1000);
    await withPlan({ plan: 'FREE', trialEndsAt }, async () => {
      expect((await w.owner.api.get('/api/employees')).body.code).toBe('TRIAL_EXPIRED');
      const login = await request('POST', '/api/auth/login', { email: w.owner.email, password: 'x' });
      expect([login.status, login.body.code]).toEqual([402, 'TRIAL_EXPIRED']);
    });
    await withPlan({ plan: 'STARTER', trialEndsAt }, async () => {
      expect((await w.owner.api.get('/api/employees')).status).toBe(200);
    });
  });
  it('a suspended company is refused', async () => {
    await withPlan({ isActive: false }, async () => {
      const res = await w.owner.api.get('/api/employees');
      expect([res.status, res.body.code]).toEqual([403, 'TENANT_SUSPENDED']);
    });
  });
});
