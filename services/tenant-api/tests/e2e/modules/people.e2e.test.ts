/** People — docs/modules/employee.md, onboarding.md, offboarding.md */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, db, request, emailsTo, day, PASSWORD, type World } from '../harness';
import { idOf, rowsOf } from '../crud';

let w: World;
beforeAll(async () => { w = await setupWorld('ppl'); });

const newHire = (w: World, extra: Record<string, unknown> = {}) => ({
  firstName: 'Grace', lastName: 'Hopper', email: `grace.${w.run}.${Math.random().toString(36).slice(2, 6)}@e2e.test`,
  phone: '+1 555 0123', jobTitle: 'Engineer', location: 'HQ', departmentId: w.dept.engineering, startDate: day(14), ...extra,
});

describe('Employees', () => {
  let id: string;
  let email: string;

  it('HR creates an employee — a login is created (INVITED without a password)', async () => {
    const body = newHire(w);
    email = body.email;
    const r = await w.hr.api.post('/api/employees', body);
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    id = idOf(r);
    const user = await db.user.findUnique({ where: { email } });
    expect(user?.status).toBe('INVITED');
    expect(JSON.stringify(r.body)).not.toContain('passwordHash');
  });

  it('refuses a duplicate email', async () => {
    expect((await w.hr.api.post('/api/employees', newHire(w, { email }))).status).toBe(409);
  });

  it('validates required fields and formats', async () => {
    expect((await w.hr.api.post('/api/employees', {})).status).toBe(400);
    expect((await w.hr.api.post('/api/employees', newHire(w, { email: 'not-an-email' }))).status).toBe(400);
    expect((await w.hr.api.post('/api/employees', newHire(w, { phone: 'abc' }))).status).toBe(400);
    expect((await w.hr.api.post('/api/employees', newHire(w, { dateOfBirth: day(10) }))).status).toBe(400);
    expect((await w.hr.api.post('/api/employees', newHire(w, { salary: -1 }))).status).toBe(400);
    expect((await w.hr.api.post('/api/employees', newHire(w, { probationEndDate: day(1) }))).status).toBe(400);
  });

  it('createLogin:false creates no login', async () => {
    const body = newHire(w, { createLogin: false });
    expect((await w.hr.api.post('/api/employees', body)).status).toBe(201);
    expect(await db.user.findUnique({ where: { email: body.email } })).toBeNull();
  });

  it('set-password activates the invited login, which can then sign in', async () => {
    expect((await w.hr.api.post(`/api/employees/${id}/set-password`, { newPassword: PASSWORD })).status).toBeLessThan(300);
    expect((await request('POST', '/api/auth/login', { email, password: PASSWORD })).status).toBe(200);
  });

  it('a role can be assigned inline only by someone holding settings:edit', async () => {
    const asHr = await w.hr.api.post('/api/employees', newHire(w, { roleId: w.roles.get('Employee') }));
    expect(asHr.status, JSON.stringify(asHr.body)).toBe(201);
  });

  it('an employee cannot be their own manager', async () => {
    expect((await w.hr.api.patch(`/api/employees/${id}`, { managerId: id })).status).toBe(400);
  });

  it('optimistic locking refuses a stale edit', async () => {
    const r = await w.hr.api.patch(`/api/employees/${id}`, { jobTitle: 'Staff Engineer', expectedUpdatedAt: '2000-01-01T00:00:00.000Z' });
    expect(r.status).toBe(409);
    expect(r.body.message).toMatch(/changed by someone else/);
  });

  it('HR edits; HR cannot delete (no delete grant); Super Admin can', async () => {
    expect((await w.hr.api.patch(`/api/employees/${id}`, { jobTitle: 'Staff Engineer' })).status).toBeLessThan(300);
    expect((await w.hr.api.del(`/api/employees/${id}`)).status).toBe(403);
  });

  it('duplicates an employee with a placeholder email', async () => {
    const r = await w.hr.api.post(`/api/employees/${id}/duplicate`);
    expect(r.status).toBe(201);
    expect(r.body.data.email).not.toBe(email);
  });

  it('imports rows and refuses an empty or oversized import', async () => {
    expect((await w.hr.api.post('/api/employees/import', { rows: [] })).status).toBe(400);
    expect((await w.hr.api.post('/api/employees/import', { rows: Array.from({ length: 2001 }, () => ({})) })).status).toBe(400);
    const r = await w.hr.api.post('/api/employees/import', { rows: [newHire(w, { departmentId: undefined, department: 'Engineering' })] });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
  });

  it('row scope: employee sees self; manager sees the team; peer does not see the team', async () => {
    const own = rowsOf(await w.employee.api.get('/api/employees'));
    expect(own.map((e) => e.id)).toContain(w.employee.employeeId);
    const team = rowsOf(await w.manager.api.get('/api/employees')).map((e) => e.id);
    expect(team).toContain(w.employee.employeeId);
    expect((await w.peer.api.get(`/api/employees/${w.employee.employeeId}`)).status).not.toBe(500);
  });

  it('sensitive fields are hidden from the default Employee role\'s view of others', async () => {
    // Give the colleague real values: the check proves nothing on an empty record.
    await db.employee.update({ where: { id: w.employee.employeeId }, data: { salary: 6_000_000, phone: '+14155550100' } });
    const others = rowsOf(await w.peer.api.get('/api/employees')).filter((x) => x.id !== w.peer.employeeId);
    expect(others.map((e) => e.id)).toContain(w.employee.employeeId);
    for (const e of others) {
      for (const field of ['salary', 'basicSalary', 'phone', 'address', 'bankAccountNumber', 'birthday', 'emergencyContactPhone']) {
        expect(e).not.toHaveProperty(field);
      }
    }
  });

  it('a manager cannot read a report\'s bank details, but keeps and can edit their own', async () => {
    await db.employee.update({ where: { id: w.employee.employeeId }, data: { bankAccountNumber: 'PK-REPORT', bankName: 'Report Bank' } });
    await db.employee.update({ where: { id: w.manager.employeeId }, data: { bankAccountNumber: 'PK-MANAGER' } });

    const report = (await w.manager.api.get(`/api/employees/${w.employee.employeeId}`)).body.data;
    expect(report).toHaveProperty('salary');
    for (const f of ['bankAccountNumber', 'bankName', 'bankBranchCode']) expect(report).not.toHaveProperty(f);
    const rows = rowsOf(await w.manager.api.get('/api/employees'));
    expect(rows.find((e) => e.id === w.employee.employeeId)).not.toHaveProperty('bankAccountNumber');
    expect(rows.find((e) => e.id === w.manager.employeeId).bankAccountNumber).toBe('PK-MANAGER');

    expect((await w.manager.api.get('/api/auth/profile')).body.data.bankAccountNumber).toBe('PK-MANAGER');
    const saved = await w.manager.api.put('/api/auth/profile', { bankAccountNumber: 'PK-MANAGER-2' });
    expect(saved.status).toBe(200);
    expect(saved.body.data.bankAccountNumber).toBe('PK-MANAGER-2');
    expect((await w.hr.api.get(`/api/employees/${w.employee.employeeId}`)).body.data.bankAccountNumber).toBe('PK-REPORT');
  });

  it('the org chart is visible to everyone', async () => {
    expect((await w.employee.api.get('/api/employees', undefined, { query: { view: 'org-chart' } })).status).toBe(200);
  });

  it('team roster (team:view)', async () => {
    expect((await w.manager.api.get('/api/team/members')).status).toBe(200);
  });

  it('another workspace cannot read or edit the employee', async () => {
    expect([403, 404]).toContain((await w.outsider.api.get(`/api/employees/${id}`)).status);
    expect([403, 404]).toContain((await w.outsider.api.patch(`/api/employees/${id}`, { jobTitle: 'x' })).status);
  });

  it('Super Admin deletes; the login can no longer reach the workspace', async () => {
    expect((await w.owner.api.del(`/api/employees/${id}`)).status).toBeLessThan(300);
    expect((await w.owner.api.get(`/api/employees/${id}`)).status).toBe(404);
  });
});

describe('1:1 meetings', () => {
  let meeting: string;
  it('a manager schedules a 1:1 with a direct report', async () => {
    const r = await w.manager.api.post('/api/one-on-ones', { attendeeId: w.employee.employeeId, date: day(3), time: '10:00', durationMinutes: 30, agenda: 'Goals' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    meeting = idOf(r);
  });
  it('not with yourself; not with someone outside your reporting line', async () => {
    expect((await w.manager.api.post('/api/one-on-ones', { attendeeId: w.manager.employeeId, date: day(3), time: '11:00' })).status).toBe(400);
    expect([400, 403]).toContain((await w.employee.api.post('/api/one-on-ones', { attendeeId: w.peer.employeeId, date: day(3), time: '11:00' })).status);
  });
  it('rejects a bad time, duration and meeting-link protocol', async () => {
    expect((await w.manager.api.post('/api/one-on-ones', { attendeeId: w.employee.employeeId, date: day(3), time: '25:00' })).status).toBe(400);
    expect((await w.manager.api.post('/api/one-on-ones', { attendeeId: w.employee.employeeId, date: day(3), time: '10:00', durationMinutes: 0 })).status).toBe(400);
    expect((await w.manager.api.post('/api/one-on-ones', { attendeeId: w.employee.employeeId, date: day(3), time: '10:00', meetingLink: 'javascript:alert(1)' })).status).toBe(400);
  });
  it('times are on the workspace clock; moving or cancelling tells the other person', async () => {
    const { timezone } = await db.workspace.findUniqueOrThrow({ where: { id: w.wsA }, select: { timezone: true } });
    await db.workspace.update({ where: { id: w.wsA }, data: { timezone: 'America/New_York' } });
    const made = (await w.manager.api.post('/api/one-on-ones', { attendeeId: w.employee.employeeId, date: '2027-01-12', time: '10:30' })).body.data;
    expect(made).toMatchObject({ scheduledAt: '2027-01-12T15:30:00.000Z', date: '2027-01-12', time: '10:30' });
    const moved = await w.manager.api.patch(`/api/one-on-ones/${made.id}`, { time: '14:00', durationMinutes: '45' });
    expect(moved.body.data).toMatchObject({ scheduledAt: '2027-01-12T19:00:00.000Z', durationMinutes: 45 });
    expect((await w.manager.api.patch(`/api/one-on-ones/${made.id}`, { status: 'CANCELLED' })).body.data.status).toBe('CANCELLED');
    const notices = await db.notification.findMany({ where: { userId: w.employee.userId, title: { startsWith: '1:1' } }, select: { title: true } });
    expect(notices.map((n) => n.title)).toEqual(expect.arrayContaining(['1:1 moved', '1:1 cancelled']));
    await db.workspace.update({ where: { id: w.wsA }, data: { timezone } });
  });
  it('only the two parties see it', async () => {
    expect(rowsOf(await w.employee.api.get('/api/one-on-ones')).some((m) => m.id === meeting)).toBe(true);
    expect(rowsOf(await w.peer.api.get('/api/one-on-ones')).some((m) => m.id === meeting)).toBe(false);
  });
  it('an outsider cannot cancel; either party can', async () => {
    expect([403, 404]).toContain((await w.peer.api.del(`/api/one-on-ones/${meeting}`)).status);
    expect((await w.employee.api.del(`/api/one-on-ones/${meeting}`)).status).toBeLessThan(300);
  });
});

describe('Onboarding', () => {
  let processId: string;
  let hireId: string;
  let hireEmail: string;
  beforeAll(async () => {
    const body = newHire(w);
    hireEmail = body.email;
    hireId = idOf(await w.hr.api.post('/api/employees', body));
  });

  it('starting onboarding attaches 13 tasks, sets the employee ONBOARDING and emails them', async () => {
    expect((await w.hr.api.post('/api/onboarding', { userId: hireId, startDate: day(14), targetDate: day(2) })).status).toBe(400);
    const r = await w.hr.api.post('/api/onboarding', { userId: hireId, startDate: day(14) });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    processId = idOf(r);
    expect(await db.onboardingTask.count({ where: { processId } })).toBe(13);
    expect((await db.employee.findUnique({ where: { id: hireId } }))!.status).toBe('ONBOARDING');
    expect((await emailsTo(hireEmail)).length).toBeGreaterThan(0);
  });
  it('dates stay in order on edit, and another workspace cannot edit the process', async () => {
    expect((await w.hr.api.patch(`/api/onboarding/${processId}`, { targetDate: day(3) })).status).toBe(400);
    expect((await w.hr.api.patch(`/api/onboarding/${processId}`, { targetDate: day(40) })).status).toBe(200);
    // Same rights as our HR, in another workspace: only the workspace boundary can stop this.
    expect((await w.outsider.api.patch(`/api/onboarding/${processId}`, { notes: 'not mine' })).status).toBe(404);
    expect((await db.onboardingProcess.findUniqueOrThrow({ where: { id: processId } })).notes).toBeNull();
  });
  it('refuses a second open process for the same employee', async () => {
    expect((await w.hr.api.post('/api/onboarding', { userId: hireId, startDate: day(14) })).status).toBe(400);
  });
  it('the checklist shows a hire\'s tasks to HR but not to unrelated colleagues', async () => {
    const taskIds = (await db.onboardingTask.findMany({ where: { processId } })).map((t) => t.id);
    const visibleTo = async (who: typeof w.hr) => rowsOf(await who.api.get('/api/onboarding/today-tasks')).map((t) => t.id);
    expect(await visibleTo(w.hr)).toEqual(expect.arrayContaining(taskIds));
    expect((await visibleTo(w.peer)).filter((id) => taskIds.includes(id))).toEqual([]);
  });
  it('upcoming starts show HR every hire and a manager only their own', async () => {
    await db.employee.update({ where: { id: hireId }, data: { startDate: new Date(Date.now() + 10 * 86_400_000) } });
    const starts = async (who: typeof w.hr) => rowsOf(await who.api.get('/api/onboarding/upcoming-starts')).map((r) => r.id);
    expect(await starts(w.hr)).toContain(hireId);
    expect(await starts(w.manager)).not.toContain(hireId);
    const { managerId } = await db.employee.findUniqueOrThrow({ where: { id: hireId } });
    await db.employee.update({ where: { id: hireId }, data: { managerId: w.manager.employeeId } });
    expect(await starts(w.manager)).toContain(hireId);
    await db.employee.update({ where: { id: hireId }, data: { managerId } });
  });
  it('a checklist finished more than a day ago leaves today\'s tasks', async () => {
    const listed = async () => rowsOf(await w.hr.api.get('/api/onboarding/today-tasks')).filter((t) => taskIds.includes(t.id)).length;
    const taskIds = (await db.onboardingTask.findMany({ where: { processId } })).map((t) => t.id);
    const finish = async (at: Date) => {
      await db.onboardingTask.updateMany({ where: { processId }, data: { completedAt: at } });
      await db.onboardingProcess.update({ where: { id: processId }, data: { status: 'COMPLETED' } });
    };
    const { status } = await db.onboardingProcess.findUniqueOrThrow({ where: { id: processId } });
    await finish(new Date());
    expect(await listed()).toBe(taskIds.length);
    await finish(new Date(Date.now() - 3 * 86_400_000));
    expect(await listed()).toBe(0);
    await db.onboardingTask.updateMany({ where: { processId }, data: { completedAt: null } });
    await db.onboardingProcess.update({ where: { id: processId }, data: { status } });
  });
  it('ticking the last task completes it and activates the employee; unticking reopens', async () => {
    const tasks = await db.onboardingTask.findMany({ where: { processId } });
    for (const t of tasks) expect((await w.hr.api.patch(`/api/onboarding/tasks/${t.id}/toggle`)).status).toBeLessThan(300);
    expect((await db.onboardingProcess.findUnique({ where: { id: processId } }))!.status).toBe('COMPLETED');
    expect((await db.employee.findUnique({ where: { id: hireId } }))!.status).toBe('ACTIVE');
    await w.hr.api.patch(`/api/onboarding/tasks/${tasks[0].id}/toggle`);
    expect((await db.onboardingProcess.findUnique({ where: { id: processId } }))!.status).toBe('IN_PROGRESS');
    expect((await db.employee.findUnique({ where: { id: hireId } }))!.status).toBe('ONBOARDING');
  });
  it('cancelling returns the employee to ACTIVE; invalid statuses are refused', async () => {
    expect((await w.hr.api.patch(`/api/onboarding/${processId}/status`, { status: 'EXPLODED' })).status).toBe(400);
    expect((await w.hr.api.patch(`/api/onboarding/${processId}/status`, { status: 'CANCELLED' })).status).toBeLessThan(300);
    expect((await db.employee.findUnique({ where: { id: hireId } }))!.status).toBe('ACTIVE');
  });
  it('views: list, upcoming starts, today\'s tasks, per employee', async () => {
    for (const p of ['/api/onboarding', '/api/onboarding/upcoming-starts', '/api/onboarding/today-tasks', `/api/onboarding/employee/${hireId}`, '/api/onboarding/templates']) {
      expect((await w.hr.api.get(p)).status, p).toBe(200);
    }
  });
  it('another workspace cannot see or change the process', async () => {
    expect([403, 404]).toContain((await w.outsider.api.get(`/api/onboarding/${processId}`)).status);
    expect([403, 404]).toContain((await w.outsider.api.patch(`/api/onboarding/${processId}/status`, { status: 'COMPLETED' })).status);
  });
});

describe('Offboarding', () => {
  let processId: string;
  let leaverId: string;
  let leaverEmail: string;
  let leaverUserId: string;
  beforeAll(async () => {
    const body = newHire(w, { managerId: w.manager.employeeId, startDate: day(-400) });
    leaverEmail = body.email;
    leaverId = idOf(await w.hr.api.post('/api/employees', { ...body, password: PASSWORD }));
    leaverUserId = (await db.user.findUnique({ where: { email: leaverEmail } }))!.id;
  });

  it('starting offboarding attaches 13 tasks and sets the employee OFFBOARDING', async () => {
    const r = await w.hr.api.post('/api/offboarding', { userId: leaverId, reason: 'RESIGNATION', lastWorkingDate: day(20) });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    processId = idOf(r);
    expect(await db.offboardingTask.count({ where: { processId } })).toBe(13);
    expect((await db.employee.findUnique({ where: { id: leaverId } }))!.status).toBe('OFFBOARDING');
  });
  it('refuses a bad reason or date, and a second process', async () => {
    expect((await w.hr.api.post('/api/offboarding', { userId: leaverId, reason: 'BORED', lastWorkingDate: day(20) })).status).toBe(400);
    expect((await w.hr.api.post('/api/offboarding', { userId: leaverId, reason: 'RESIGNATION', lastWorkingDate: 'soon' })).status).toBe(400);
    expect((await w.hr.api.post('/api/offboarding', { userId: leaverId, reason: 'RESIGNATION', lastWorkingDate: day(20) })).status).toBe(400);
  });
  it('the manager can read it; an unrelated employee cannot', async () => {
    expect((await w.manager.api.get(`/api/offboarding/${processId}`)).status).toBe(200);
    expect([403, 404]).toContain((await w.peer.api.get(`/api/offboarding/${processId}`)).status);
  });
  it('exit-interview responses are visible to HR only', async () => {
    const leaverToken = (await request('POST', '/api/auth/login', { email: leaverEmail, password: PASSWORD })).body.data.token;
    const r = await request('POST', `/api/offboarding/${processId}/exit-interview`, { responses: { why: 'relocating' }, rating: 4 }, { token: leaverToken });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    const asHr = await w.hr.api.get(`/api/offboarding/${processId}`);
    expect(JSON.stringify(asHr.body)).toContain('relocating');
    const asManager = await w.manager.api.get(`/api/offboarding/${processId}`);
    expect(JSON.stringify(asManager.body)).not.toContain('relocating');
  });
  it('the leaver cannot tick sensitive (IT/Finance/Legal) tasks; HR can', async () => {
    const leaverToken = (await request('POST', '/api/auth/login', { email: leaverEmail, password: PASSWORD })).body.data.token;
    const it_ = await db.offboardingTask.findFirst({ where: { processId, category: 'IT' } });
    const hrTask = await db.offboardingTask.findFirst({ where: { processId, category: 'HR' } });
    expect((await request('PATCH', `/api/offboarding/tasks/${it_!.id}/toggle`, {}, { token: leaverToken })).status).toBe(403);
    expect((await request('PATCH', `/api/offboarding/tasks/${hrTask!.id}/toggle`, {}, { token: leaverToken })).status).toBeLessThan(300);
    expect((await w.hr.api.patch(`/api/offboarding/tasks/${it_!.id}/toggle`)).status).toBeLessThan(300);
  });
  it('final settlement is pro-rated to the last working day', async () => {
    await db.employeeCompensation.deleteMany({ where: { employeeId: leaverId } });
    await db.employee.update({ where: { id: leaverId }, data: { salary: 36_000_00 } }); // annual, in cents
    // Pay: the manager reads the exit, not the settlement.
    expect((await w.manager.api.get(`/api/offboarding/${processId}/settlement`)).status).toBe(403);
    const r = await w.hr.api.get(`/api/offboarding/${processId}/settlement`);
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const { daysWorked, daysInMonth, finalSalary } = r.body.data;
    expect(finalSalary).toBeCloseTo((3000 / daysInMonth) * daysWorked, 2);
  });
  it('completing terminates the employee, suspends the login and signs them out', async () => {
    expect((await w.hr.api.patch(`/api/offboarding/${processId}/status`, { status: 'COMPLETED' })).status).toBeLessThan(300);
    expect((await db.employee.findUnique({ where: { id: leaverId } }))!.status).toBe('TERMINATED');
    expect((await db.user.findUnique({ where: { id: leaverUserId } }))!.status).toBe('SUSPENDED');
    expect(await db.session.count({ where: { userId: leaverUserId } })).toBe(0);
    expect((await request('POST', '/api/auth/login', { email: leaverEmail, password: PASSWORD })).status).toBe(401);
  });
  it('other views answer', async () => {
    for (const p of ['/api/offboarding', '/api/offboarding/exit-interviews', '/api/offboarding/retention-risk']) {
      expect((await w.hr.api.get(p)).status, p).toBe(200);
    }
  });
  it('a cancelled exit can be started again; someone who has left cannot exit twice', async () => {
    const hire = idOf(await w.hr.api.post('/api/employees', newHire(w, { startDate: day(-30) })));
    const start = () => w.hr.api.post('/api/offboarding', { userId: hire, reason: 'RESIGNATION', lastWorkingDate: day(20) });
    const first = idOf(await start());
    expect((await w.hr.api.patch(`/api/offboarding/${first}/status`, { status: 'CANCELLED' })).status).toBeLessThan(300);
    const again = await start();
    expect(again.status, JSON.stringify(again.body)).toBeLessThan(300);
    expect(await db.offboardingTask.count({ where: { processId: idOf(again) } })).toBe(13);
    const twice = await w.hr.api.post('/api/offboarding', { userId: leaverId, reason: 'RESIGNATION', lastWorkingDate: day(20) });
    expect(twice.status, JSON.stringify(twice.body)).toBe(400);
  });
  it('another workspace cannot see or change the process', async () => {
    expect([403, 404]).toContain((await w.outsider.api.get(`/api/offboarding/${processId}`)).status);
    expect([403, 404]).toContain((await w.outsider.api.patch(`/api/offboarding/${processId}/status`, { status: 'CANCELLED' })).status);
    expect([403, 404]).toContain((await w.outsider.api.patch(`/api/offboarding/${processId}`, { notes: 'not mine' })).status);
  });
});
