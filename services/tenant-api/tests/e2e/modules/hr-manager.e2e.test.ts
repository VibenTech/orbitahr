/**
 * What an HR Manager does from the generic row menus and edit forms, and what
 * the role must be refused. See docs/modules/rbac.md.
 */
import { beforeAll, describe, expect, it } from 'bun:test';
import { data, db, day, setupWorld, type World } from '../harness';
import { idOf, rowsOf } from '../crud';

let w: World;
beforeAll(async () => { w = await setupWorld('hrm'); });

const archive = () => ({ archivedAt: new Date().toISOString() });
const noticesFor = (employeeUserId: string) =>
  db.notification.findMany({ where: { userId: employeeUserId }, select: { title: true, message: true } });
/** Notices are written after the response. */
async function waitForNotice(userId: string, text: RegExp): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const hit = (await noticesFor(userId)).find((n) => text.test(`${n.title} ${n.message}`));
    if (hit) return `${hit.title} ${hit.message}`;
    await Bun.sleep(50);
  }
  throw new Error(`no notice matching ${text}`);
}

describe('Editing and archiving', () => {
  it('wellness program: PATCH edits it, archiving removes it', async () => {
    const id = idOf(await w.hr.api.post('/api/wellness', { name: w.uniq('Steps'), type: 'physical', startDate: day(5), durationWeeks: 4 }));
    data(await w.hr.api.patch(`/api/wellness/${id}`, { durationWeeks: 8 }));
    expect((await db.wellnessProgram.findUnique({ where: { id } }))!.durationWeeks).toBe(8);
    data(await w.hr.api.patch(`/api/wellness/${id}`, archive()));
    expect(rowsOf(await w.hr.api.get('/api/wellness')).some((r: any) => r.id === id)).toBe(false);
  });

  it('disciplinary case: every form field saves, with the same checks as creating one', async () => {
    const id = idOf(await w.hr.api.post('/api/disciplinary', { employeeId: w.peer.employeeId, type: 'VERBAL_WARNING', reportedDate: day(-3) }));
    data(await w.hr.api.patch(`/api/disciplinary/${id}`, { description: 'Late twice', reportedDate: day(-2) }));
    const row = await db.disciplinaryCase.findUnique({ where: { id } });
    expect(row!.description).toBe('Late twice');
    expect(row!.reportedDate.toISOString().slice(0, 10)).toBe(day(-2));
    expect((await w.hr.api.patch(`/api/disciplinary/${id}`, { reportedDate: day(5) })).status).toBe(400);
    expect((await w.hr.api.patch(`/api/disciplinary/${id}`, { investigatorId: w.peer.employeeId })).status).toBe(400);
  });

  it('kudos: can be opened, but a private one only by those involved or HR', async () => {
    const id = idOf(await w.employee.api.post('/api/recognition', { toUserId: w.manager.employeeId, badge: 'TEAM_PLAYER', message: 'Quiet thanks', isPublic: false }));
    expect((await w.employee.api.get(`/api/recognition/${id}`)).status).toBe(200);
    expect((await w.peer.api.get(`/api/recognition/${id}`)).status).toBe(404);
    expect((await w.outsider.api.get(`/api/recognition/${id}`)).status).toBe(404);
    expect(data(await w.hr.api.get(`/api/recognition/${id}`)).message).toBe('Quiet thanks');
    data(await w.hr.api.patch(`/api/recognition/${id}`, archive()));
    expect((await w.hr.api.get(`/api/recognition/${id}`)).status).toBe(404);
  });

  it('survey: archiving takes it off the list', async () => {
    const id = idOf(await w.hr.api.post('/api/pulse-surveys', { name: w.uniq('Pulse'), audience: 'Everyone', deadline: day(10) }));
    data(await w.hr.api.patch(`/api/pulse-surveys/${id}`, archive()));
    expect(rowsOf(await w.hr.api.get('/api/pulse-surveys')).some((r: any) => r.id === id)).toBe(false);
  });

  it('shift assignment: one under way ends yesterday, a future one goes away', async () => {
    const scheduleId = idOf(await w.hr.api.post('/api/schedules', { name: w.uniq('Early'), start: '08:00', end: '16:00' }));
    const running = idOf(await w.hr.api.post('/api/schedule-assignments', { employeeId: w.employee.employeeId, scheduleId, startDate: day(-10) }));
    data(await w.hr.api.patch(`/api/schedule-assignments/${running}`, archive()));
    const ended = await db.scheduleAssignment.findUnique({ where: { id: running } });
    expect(ended!.endDate!.getTime()).toBeLessThan(Date.now());
    const future = idOf(await w.hr.api.post('/api/schedule-assignments', { employeeId: w.peer.employeeId, scheduleId, startDate: day(10) }));
    data(await w.hr.api.patch(`/api/schedule-assignments/${future}`, archive()));
    expect(await db.scheduleAssignment.findUnique({ where: { id: future } })).toBeNull();
  });

  it('interview panel and rubric template open for editing', async () => {
    const panel = idOf(await w.hr.api.post('/api/interviews/panels', { name: 'Final', stage: 'Onsite', members: ['A'] }));
    expect(data(await w.hr.api.get(`/api/interviews/panels/${panel}`)).name).toBe('Final');
    const template = idOf(await w.hr.api.post('/api/interviews/templates', { name: 'Practical', type: 'TECHNICAL', stages: 2, criteria: ['Depth'] }));
    expect(data(await w.hr.api.get(`/api/interviews/templates/${template}`)).stages).toBe(2);
    expect((await w.outsider.api.get(`/api/interviews/panels/${panel}`)).status).toBe(404);
  });
});

describe('Pay changes', () => {
  it('a new base salary keeps the structure and reaches workforce planning', async () => {
    const structure = await db.salaryStructure.create({ data: { workspaceId: w.wsA, name: w.uniq('Std') } as any });
    const pay = (body: object) => w.hr.api.post('/api/employee-compensation', { employeeId: w.employee.employeeId, payFrequency: 'MONTHLY', ...body });
    data(await pay({ baseSalary: 1000, structureId: structure.id, effectiveFrom: day(-60) }));
    const next = data(await pay({ baseSalary: 2000, effectiveFrom: day(-1) }));
    expect(next.structureId).toBe(structure.id);

    const budget = JSON.stringify(data(await w.hr.api.get('/api/workforce/budget')));
    expect(budget).toContain('24000');
  });
});

describe('Decisions reach the employee', () => {
  it('a rejected leave never quotes the employee their own reason', async () => {
    const type = await db.leaveType.create({ data: { code: `HR${w.run}`.slice(0, 40), name: w.uniq('Casual'), isPaid: false } });
    const request = await db.leaveRequest.create({
      data: { workspaceId: w.wsA, employeeId: w.employee.employeeId, leaveTypeId: type.id, startDate: new Date(day(20)), endDate: new Date(day(20)), days: 1, reason: 'Hospital visit', status: 'PENDING_HR' } as any,
    });
    data(await w.hr.api.patch(`/api/leave/${request.id}`, { status: 'rejected' }));
    expect(await waitForNotice(w.employee.userId, /rejected/i)).not.toContain('Hospital visit');
  });

  it('a reward request is decided once, never by its owner, and the employee hears', async () => {
    const item = idOf(await w.hr.api.post('/api/rewards/items', { name: w.uniq('Mug'), pointsCost: 10 }));
    for (const who of [w.hr, w.peer]) {
      data(await w.employee.api.post('/api/recognition', { toUserId: who.employeeId, badge: 'GREAT_IDEA', message: 'Thanks a lot', points: 50 }));
    }
    const own = idOf(await w.hr.api.post('/api/rewards/redemptions', { rewardItemId: item }));
    expect((await w.hr.api.patch(`/api/rewards/redemptions/${own}`, { status: 'APPROVED' })).status).toBe(403);
    const theirs = idOf(await w.peer.api.post('/api/rewards/redemptions', { rewardItemId: item }));
    data(await w.hr.api.patch(`/api/rewards/redemptions/${theirs}`, { status: 'REJECTED' }));
    await waitForNotice(w.peer.userId, /back in your balance/);
    expect((await w.hr.api.patch(`/api/rewards/redemptions/${theirs}`, { status: 'APPROVED' })).status).toBe(400);
  });

  it('award nominations: HR sees those waiting, decides once, and the winner hears', async () => {
    const award = idOf(await w.hr.api.post('/api/awards', { name: w.uniq('Star'), description: 'Best work' }));
    const nomination = idOf(await w.employee.api.post(`/api/awards/${award}/nominate`, { nomineeId: w.peer.employeeId, note: 'Great quarter' }));
    const own = idOf(await w.employee.api.post(`/api/awards/${award}/nominate`, { nomineeId: w.hr.employeeId }));
    expect((await w.employee.api.get('/api/awards/nominations')).status).toBe(403);
    expect((await w.employee.api.get(`/api/awards/${award}/nominations`)).status).toBe(403);
    expect(rowsOf(await w.hr.api.get('/api/awards/nominations')).some((n: any) => n.id === nomination)).toBe(true);
    expect(rowsOf(await w.outsider.api.get('/api/awards/nominations'))).toHaveLength(0);
    expect((await w.hr.api.patch(`/api/awards/nominations/${own}`, { status: 'APPROVED' })).status).toBe(403);
    data(await w.hr.api.patch(`/api/awards/nominations/${nomination}`, { status: 'APPROVED' }));
    await waitForNotice(w.peer.userId, /award/i);
    expect((await w.hr.api.patch(`/api/awards/nominations/${nomination}`, { status: 'REJECTED' })).status).toBe(400);
  });
});

describe('HR is refused', () => {
  it('deleting records', async () => {
    const asset = idOf(await w.hr.api.post('/api/assets', { name: w.uniq('Laptop'), category: 'IT Equipment', condition: 'NEW' }));
    for (const path of [`/api/employees/${w.peer.employeeId}`, `/api/assets/${asset}`]) {
      expect((await w.hr.api.del(path)).status, path).toBe(403);
    }
  });

  it('creating or changing workspaces', async () => {
    expect((await w.hr.api.post('/api/workspaces', { name: 'New', slug: w.uniq('new').replace(/\s/g, '-') })).status).toBe(403);
    expect((await w.hr.api.del(`/api/workspaces/${w.wsA}`)).status).toBe(403);
  });
});
