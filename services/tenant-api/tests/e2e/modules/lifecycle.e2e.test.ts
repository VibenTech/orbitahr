/** Employee lifecycle workflows — real HTTP routes, permissions and DB transitions. */
import { beforeAll, describe, expect, it } from 'bun:test';
import { data, day, db, setupWorld, type World } from '../harness';

let w: World;
beforeAll(async () => { w = await setupWorld('lifecycle'); });

describe('Onboarding', () => {
  let processId: string;
  let firstTaskId: string;

  it('creates a process and its default tasks; employee status follows the process', async () => {
    expect((await w.noperm.api.post('/api/onboarding', { userId: w.employee.employeeId, startDate: day(1) })).status).toBe(403);
    expect((await w.hr.api.post('/api/onboarding', { userId: w.employee.employeeId, startDate: 'bad-date' })).status).toBe(400);
    const created = await w.hr.api.post('/api/onboarding', {
      userId: w.employee.employeeId, startDate: day(1), targetDate: day(30), notes: 'QA hire',
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const row = data<any>(created);
    processId = row.id;
    expect(row.tasks.length).toBeGreaterThan(5);
    firstTaskId = row.tasks[0].id;
    expect((await w.hr.api.post('/api/onboarding', { userId: w.employee.employeeId, startDate: day(1) })).status).toBe(400);
    expect((await w.employee.api.get('/api/onboarding')).status).toBe(200);
    expect(data<any[]>((await w.employee.api.get('/api/onboarding'))).some((p) => p.id === processId)).toBe(true);
    expect((await w.peer.api.get(`/api/onboarding/${processId}`)).status).toBe(403);
    expect((await w.employee.api.get(`/api/onboarding/${processId}`)).status).toBe(200);
    const inbox = await w.employee.api.get('/api/notifications');
    expect(inbox.status).toBe(200);
    expect(JSON.stringify(inbox.body)).toMatch(/onboarding has started/i);
  });

  it('lets the employee complete their task and HR transition the process', async () => {
    const completed = await w.employee.api.patch(`/api/onboarding/tasks/${firstTaskId}/toggle`, {});
    expect(completed.status, JSON.stringify(completed.body)).toBe(200);
    expect(data<any>(completed).completedAt).toBeTruthy();
    expect((await w.noperm.api.patch(`/api/onboarding/${processId}/status`, { status: 'COMPLETED' })).status).toBe(403);
    expect((await w.hr.api.patch(`/api/onboarding/${processId}/status`, { status: 'invalid' })).status).toBe(400);
    const updated = await w.hr.api.patch(`/api/onboarding/${processId}/status`, { status: 'COMPLETED' });
    expect(updated.status).toBe(200);
    expect(data<any>(updated).status).toBe('COMPLETED');
    expect((await w.hr.api.get('/api/onboarding/upcoming-starts')).status).toBe(200);
    expect((await w.hr.api.get('/api/onboarding/templates')).status).toBe(200);
    expect((await w.hr.api.get('/api/onboarding/today-tasks')).status).toBe(200);
  });
});

describe('Offboarding', () => {
  let processId: string;
  let process: any;

  it('initiates a workspace-scoped exit and creates the checklist', async () => {
    await db.employee.update({ where: { id: w.peer.employeeId }, data: { salary: 3100 } });
    expect((await w.hr.api.post('/api/offboarding', { userId: w.peer.employeeId, reason: 'OTHER', lastWorkingDate: day(10) })).status).toBe(400);
    const created = await w.hr.api.post('/api/offboarding', {
      userId: w.peer.employeeId, reason: 'RESIGNATION', lastWorkingDate: day(30), notes: 'QA exit',
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    process = data<any>(created);
    processId = process.id;
    expect(process.tasks.length).toBeGreaterThan(5);
    expect((await w.outsider.api.get(`/api/offboarding/${processId}`)).status).toBe(404);
    expect((await w.peer.api.get(`/api/offboarding/${processId}`)).status).toBe(200);
    expect((await w.hr.api.get(`/api/offboarding/${processId}/settlement`)).status).toBe(200);
    expect((await w.hr.api.post('/api/offboarding', { userId: w.peer.employeeId, reason: 'RESIGNATION', lastWorkingDate: day(30) })).status).toBe(400);
  });

  it('scopes exit tasks, saves the exit interview, and supports terminal status changes', async () => {
    const sensitive = process.tasks.find((task: any) => task.category === 'IT');
    expect((await w.peer.api.patch(`/api/offboarding/tasks/${sensitive.id}/toggle`, {})).status).toBe(403);
    const general = process.tasks.find((task: any) => task.category === 'HR');
    const toggled = await w.peer.api.patch(`/api/offboarding/tasks/${general.id}/toggle`, {});
    expect(toggled.status, JSON.stringify(toggled.body)).toBe(200);
    expect(data<any>(toggled).completedAt).toBeTruthy();

    expect((await w.peer.api.post(`/api/offboarding/${processId}/exit-interview`, { responses: {}, rating: 9 })).status).toBe(400);
    const interview = await w.peer.api.post(`/api/offboarding/${processId}/exit-interview`, {
      responses: { reason: 'Career growth' }, rating: 4, summary: 'Constructive feedback',
    });
    expect(interview.status, JSON.stringify(interview.body)).toBe(200);
    expect(data<any>(interview).rating).toBe(4);
    const hrInterviews = await w.hr.api.get('/api/offboarding/exit-interviews');
    expect(hrInterviews.status).toBe(200);
    expect((data<any[]>(hrInterviews)).length).toBeGreaterThan(0);
    // Exit feedback is confidential: the leaver's colleagues and manager get an empty list.
    for (const who of [w.employee, w.manager]) {
      const r = await who.api.get('/api/offboarding/exit-interviews');
      if (r.status === 200) expect(data<any[]>(r)).toEqual([]);
      else expect(r.status).toBe(403);
    }
    expect((await w.hr.api.get('/api/offboarding/retention-risk')).status).toBe(200);

    expect((await w.hr.api.patch(`/api/offboarding/${processId}/status`, { status: 'COMPLETED' })).status).toBe(200);
    expect((await w.hr.api.get(`/api/offboarding/${processId}`)).status).toBe(200);
  });
});
