import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { data, db, setupWorld, type World } from '../harness';

let w: World;
let savedEmailSettings: Array<{ key: string; value: string; category: string; isSensitive: boolean }> = [];

beforeAll(async () => {
  w = await setupWorld('actions');
  savedEmailSettings = await db.setting.findMany({
    where: { category: { in: ['email_notifications', 'email_delivery'] } },
    select: { key: true, value: true, category: true, isSensitive: true },
  });
});

afterAll(async () => {
  // These are tenant-wide settings. Put the disposable E2E tenant back exactly
  // as it was so repeated runs do not leak preference state between suites.
  await db.setting.deleteMany({ where: { category: { in: ['email_notifications', 'email_delivery'] } } });
  if (savedEmailSettings.length) {
    await Promise.all(savedEmailSettings.map((row) => db.setting.upsert({
      where: { key: row.key }, update: row, create: row,
    })));
  }
});

describe('departments: create, list, update, delete, and workspace isolation', () => {
  it('validates writes, supports the full lifecycle, and hides another workspace department', async () => {
    expect((await w.noperm.api.post('/api/departments', { name: 'Denied' })).status).toBe(403);
    expect((await w.owner.api.post('/api/departments', { name: '' })).status).toBe(400);

    const created = await w.owner.api.post('/api/departments', {
      name: w.uniq('Field Operations'), description: 'First draft',
    });
    expect(created.status).toBe(201);
    const department = data<any>(created);
    expect(department.name).toBe(w.uniq('Field Operations'));
    expect(data<any[]>((await w.hr.api.get('/api/departments'))).some((row) => row.id === department.id)).toBe(true);
    expect((await w.outsider.api.get(`/api/departments/${department.id}`)).status).toBe(404);

    const updated = await w.owner.api.patch(`/api/departments/${department.id}`, { description: null });
    expect(updated.status).toBe(200);
    expect(data<any>(updated).description).toBeNull();
    expect((await w.owner.api.del(`/api/departments/${department.id}`)).status).toBe(200);
    expect((await w.owner.api.get(`/api/departments/${department.id}`)).status).toBe(404);
  });
});

describe('schedules: duplicate validation, publish, bulk restore, and delete', () => {
  it('creates shifts, rejects duplicate names, publishes assigned shifts, and restores a bulk delete', async () => {
    const name = w.uniq('Day Shift');
    const create = () => w.owner.api.post('/api/schedules', { name, startTime: '09:00', endTime: '17:00', recurrence: 'weekdays' });
    const created = await create();
    expect(created.status).toBe(201);
    const shift = data<any>(created);
    expect((await create()).status).toBe(409);

    const assignment = await w.owner.api.post('/api/schedule-assignments', {
      scheduleId: shift.id, employeeId: w.employee.employeeId, startDate: new Date().toISOString().slice(0, 10),
    });
    expect(assignment.status).toBe(201);
    const edit = await w.owner.api.patch(`/api/schedules/${shift.id}`, { color: 'teal' });
    expect(data<any>(edit).color).toBe('teal');
    const published = await w.owner.api.post('/api/schedules/publish', {});
    expect(published.status).toBe(200);
    expect(data<any>(await w.owner.api.get(`/api/schedules/${shift.id}`)).publishedAt).not.toBeNull();

    expect((await w.owner.api.post('/api/schedules/bulk', { ids: [shift.id], action: 'delete' })).status).toBe(200);
    expect((await w.owner.api.get(`/api/schedules/${shift.id}`)).status).toBe(404);
    expect((await w.owner.api.post('/api/schedules/bulk', { ids: [shift.id], action: 'restore' })).status).toBe(200);
    expect((await w.owner.api.get(`/api/schedules/${shift.id}`)).status).toBe(200);
    expect((await w.owner.api.del(`/api/schedules/${shift.id}`)).status).toBe(200);
  });
});

describe('attendance self-service clock actions', () => {
  it('requires an employee clock grant and enforces check-in, break, and check-out transitions', async () => {
    expect((await w.noperm.api.post('/api/attendance/check-in', {})).status).toBe(403);
    expect((await w.employee.api.post('/api/attendance/check-out', {})).status).toBe(400);

    const checkIn = await w.employee.api.post('/api/attendance/check-in', { source: 'WEB', isRemote: true });
    expect(checkIn.status).toBe(200);
    expect(data<any>(checkIn).checkIn).toBeTruthy();
    expect((await w.employee.api.post('/api/attendance/check-in', {})).status).toBe(400);

    expect((await w.employee.api.post('/api/attendance/break/start', {})).status).toBe(200);
    expect((await w.employee.api.post('/api/attendance/break/start', {})).status).toBe(400);
    expect((await w.employee.api.post('/api/attendance/break/end', {})).status).toBe(200);
    const checkOut = await w.employee.api.post('/api/attendance/check-out', {});
    expect(checkOut.status).toBe(200);
    expect(data<any>(checkOut).checkOut).toBeTruthy();
    expect((await w.employee.api.post('/api/attendance/check-out', {})).status).toBe(400);
    expect(data<any>(await w.employee.api.get('/api/attendance/today')).checkOut).toBeTruthy();
  });
});

describe('projects and tasks: create, comment, update, delete, and workspace isolation', () => {
  it('keeps every task attached to its workspace project through its lifecycle', async () => {
    expect((await w.owner.api.post('/api/projects', { name: '' })).status).toBe(400);
    const projectResponse = await w.owner.api.post('/api/projects', {
      name: w.uniq('Delivery Plan'), description: 'E2E project', memberIds: [w.employee.employeeId],
    });
    expect(projectResponse.status).toBe(201);
    const project = data<any>(projectResponse);
    expect((await w.outsider.api.get(`/api/projects/${project.id}`)).status).toBe(404);
    expect((await w.owner.api.post('/api/tasks', { title: 'Missing project', projectId: 'missing-project' })).status).toBe(404);

    const taskResponse = await w.owner.api.post('/api/tasks', {
      title: w.uniq('Prepare launch'), projectId: project.id,
      assigneeIds: [w.employee.employeeId], tags: ['e2e'], priority: 'HIGH',
    });
    expect(taskResponse.status).toBe(201);
    const task = data<any>(taskResponse);
    expect(task.projectId).toBe(project.id);
    expect((await w.outsider.api.get(`/api/tasks/${task.id}`)).status).toBe(404);

    const comment = await w.owner.api.post(`/api/tasks/${task.id}/comments`, { content: 'Ready for review' });
    expect(comment.status).toBe(201);
    expect(data<any>(comment).content).toBe('Ready for review');
    const updated = await w.owner.api.patch(`/api/tasks/${task.id}`, { status: 'IN_PROGRESS', priority: 'URGENT' });
    expect(updated.status).toBe(200);
    expect(data<any>(updated)).toMatchObject({ status: 'IN_PROGRESS', priority: 'URGENT' });
    expect((await w.owner.api.del(`/api/tasks/${task.id}`)).status).toBe(200);
    expect((await w.owner.api.get(`/api/tasks/${task.id}`)).status).toBe(404);
    expect((await w.owner.api.del(`/api/projects/${project.id}`)).status).toBe(200);
  });
});

describe('tenant email settings endpoints', () => {
  it('persists per-event preferences and masks SMTP credentials in the HTTP response', async () => {
    expect((await w.noperm.api.get('/api/settings/email-notifications')).status).toBe(403);
    const saved = await w.owner.api.put('/api/settings/email-notifications', {
      preferences: { task_assigned: false, expense_decision: false },
    });
    expect(saved.status).toBe(200);
    expect(data<any>(await w.owner.api.get('/api/settings/email-notifications')).preferences)
      .toMatchObject({ task_assigned: false, expense_decision: false, project_member_added: true });
    expect((await w.owner.api.put('/api/settings/email-notifications', { preferences: { unknown_event: true } })).status).toBe(400);

    const delivery = await w.owner.api.put('/api/settings/email-delivery', { settings: {
      provider: 'custom_smtp', host: 'smtp.example.test', port: 587, secure: false,
      username: 'e2e-mailer', password: 'e2e-secret-password', fromEmail: 'people@example.test', fromName: 'E2E People',
    } });
    expect(delivery.status).toBe(200);
    expect(data<any>(delivery).settings).toMatchObject({ provider: 'custom_smtp', password: '', hasPassword: true });
    const stored = await db.setting.findUnique({ where: { key: 'email.smtp.password' } });
    expect(stored?.value).not.toContain('e2e-secret-password');
    expect((await w.owner.api.put('/api/settings/email-delivery', { settings: { provider: 'invalid' } })).status).toBe(400);
    expect((await w.owner.api.post('/api/settings/email-delivery/test', { recipient: 'qa@example.test' })).status).toBe(400);
  });
});
