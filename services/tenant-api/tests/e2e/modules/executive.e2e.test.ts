/**
 * A custom Executive role: sees the whole company, approves, and edits nothing.
 * The same pages must narrow to a department when that is all a role was given.
 */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, db, day, data, grant, type World } from '../harness';
import { idOf, rowsOf } from '../crud';

let w: World;
/** Sales, with no reports: whatever they see comes from the role, not the org chart. */
let exec: World['noperm'];
let hireProcess: string;
let leaverProcess: string;

const view = (scope: string) => grant(w.noAccessRoleId, [
  ...['onboarding', 'offboarding', 'dashboard', 'team', 'announcements'].map((module) => ({ module, action: 'view', scope })),
  { module: 'announcements', action: 'create', scope: 'all' },
]);
const ids = async (path: string) => rowsOf(await exec.api.get(path)).map((p) => p.id);

beforeAll(async () => {
  w = await setupWorld('exec');
  exec = w.noperm;
  const hire = await w.hr.api.post('/api/onboarding', { userId: w.employee.employeeId, startDate: day(0), targetDate: day(0), tasks: [{ title: 'Laptop' }] });
  hireProcess = idOf(hire);
  expect(hireProcess).toBeTruthy();
  await db.employeeCompensation.create({ data: { workspaceId: w.wsA, employeeId: w.manager.employeeId, baseSalary: 500_000, payFrequency: 'MONTHLY', effectiveFrom: new Date('2024-01-01') } as any });
  leaverProcess = idOf(await w.hr.api.post('/api/offboarding', { userId: w.manager.employeeId, reason: 'RESIGNATION', lastWorkingDate: day(20) }));
  expect(leaverProcess).toBeTruthy();
});

describe('Joiners and leavers follow the view scope', () => {
  it('the whole company', async () => {
    await view('all');
    expect(await ids('/api/onboarding')).toContain(hireProcess);
    expect(await ids('/api/offboarding')).toContain(leaverProcess);
    expect((await exec.api.get(`/api/onboarding/${hireProcess}`)).status).toBe(200);
    expect((await exec.api.get(`/api/offboarding/${leaverProcess}`)).status).toBe(200);
  });

  it('the dashboard counts what the pages list', async () => {
    const summary = data(await exec.api.get('/api/dashboard/summary'));
    expect(summary.onboarding).toEqual({ onboarding: 1, offboarding: 1 });
  });

  it('reading them gives no say over the checklists', async () => {
    const leaver = rowsOf(await exec.api.get('/api/offboarding')).find((p) => p.id === leaverProcess);
    expect(leaver.tasks.length).toBeGreaterThan(0);
    expect(leaver.tasks.every((t: any) => t.canToggle === false)).toBe(true);
    expect((await exec.api.patch(`/api/offboarding/tasks/${leaver.tasks[0].id}/toggle`)).status).toBe(403);
    for (const t of rowsOf(await exec.api.get('/api/onboarding/today-tasks'))) expect(t.canToggle).toBe(false);
    const asHr = rowsOf(await w.hr.api.get('/api/offboarding')).find((p) => p.id === leaverProcess);
    expect(asHr.tasks.every((t: any) => t.canToggle === true)).toBe(true);
  });

  for (const scope of ['department', 'own']) {
    it(`${scope} scope leaves out other departments`, async () => {
      await view(scope);
      expect(await ids('/api/onboarding')).not.toContain(hireProcess);
      expect(await ids('/api/offboarding')).not.toContain(leaverProcess);
      expect((await exec.api.get(`/api/onboarding/${hireProcess}`)).status).toBe(403);
      expect((await exec.api.get(`/api/offboarding/${leaverProcess}`)).status).toBe(403);
    });
  }
});

describe('Final pay of a leaver', () => {
  const settlement = (who: World['hr']) => who.api.get(`/api/offboarding/${leaverProcess}/settlement`);

  it('is for HR, the leaver and whole-company viewers', async () => {
    await view('all');
    for (const who of [w.hr, w.manager, exec]) expect((await settlement(who)).status).toBe(200);
  });

  it('is refused to everyone else', async () => {
    await view('department');
    for (const who of [w.employee, w.peer, exec]) expect((await settlement(who)).status).toBe(403);
  });
});

describe('Announcements by someone who may write but not edit', () => {
  const post = (who: World['hr'], status: string, extra = {}) =>
    who.api.post('/api/announcements', { title: w.uniq('Note'), body: 'Text', category: 'news', status, ...extra });

  it('they finish and publish their own draft', async () => {
    const id = idOf(await post(exec, 'draft'));
    expect((await exec.api.patch(`/api/announcements/${id}`, { body: 'Better text' })).status).toBe(200);
    const live = await exec.api.patch(`/api/announcements/${id}`, { status: 'published' });
    expect(data(live).status).toBe('published');
    expect((await exec.api.patch(`/api/announcements/${id}`, { body: 'Too late' })).status).toBe(403);
  });

  it('they move their own scheduled post', async () => {
    const id = idOf(await post(exec, 'scheduled', { publishDate: day(5) }));
    expect((await exec.api.patch(`/api/announcements/${id}`, { publishDate: day(7) })).status).toBe(200);
  });

  it("someone else's draft is not theirs to change", async () => {
    const id = idOf(await post(w.hr, 'draft'));
    expect((await exec.api.patch(`/api/announcements/${id}`, { body: 'x' })).status).toBe(403);
    expect((await w.hr.api.patch(`/api/announcements/${id}`, { body: 'x' })).status).toBe(200);
    expect((await w.employee.api.patch(`/api/announcements/${id}`, { body: 'x' })).status).toBe(403);
  });
});

describe('Cancelling leave that has started', () => {
  const approved = async (from: number, to: number) => {
    const leaveTypeId = idOf(await w.hr.api.post('/api/leave-types', { code: w.uniq(`LV${from + 10}`).slice(0, 40), name: w.uniq('Leave'), isPaid: true }));
    return (await db.leaveRequest.create({
      data: { workspaceId: w.wsA, employeeId: w.employee.employeeId, leaveTypeId, startDate: new Date(day(from)), endDate: new Date(day(to)), days: 1, status: 'APPROVED' } as any,
    })).id;
  };

  it('is for HR, not the person who took it', async () => {
    const id = await approved(-3, -2);
    const own = await w.employee.api.post(`/api/leave/${id}/cancel`);
    expect(own.status).toBe(400);
    expect(own.body.message).toContain('already started');
    expect((await w.hr.api.post(`/api/leave/${id}/cancel`)).status).toBe(200);
  });

  it('approved leave still ahead can be cancelled by its owner', async () => {
    expect((await w.employee.api.post(`/api/leave/${await approved(20, 21)}/cancel`)).status).toBe(200);
  });
});
