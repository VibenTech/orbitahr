/**
 * A custom Project Manager role: runs every project, sees the staff directory,
 * and otherwise has only their own records.
 */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, db, day, type World } from '../harness';
import { idOf, rowsOf } from '../crud';

const perm = (module: string, action: string, scope: string, fields: object = { mode: 'all', list: [] }) => ({ module, action, scope, fields });

let w: World;
let pmId: string;
let project: string;
const patch = (body: object) => w.noperm.api.patch(`/api/projects/${project}`, body);

beforeAll(async () => {
  w = await setupWorld('pm');
  pmId = w.noperm.employeeId!;
  const role = await w.owner.api.post('/api/roles', {
    name: w.uniq('Project Manager'),
    permissions: [
      ...['view', 'create', 'edit'].map((a) => perm('projects', a, 'all')),
      perm('employee', 'view', 'own'),
      perm('org-chart', 'view', 'all'),
      perm('benefits', 'view', 'own'),
    ],
  });
  expect(role.status, JSON.stringify(role.body)).toBeLessThan(300);
  await db.roleAssignment.deleteMany({ where: { userId: w.noperm.userId } });
  await w.owner.api.post(`/api/roles/${idOf(role)}/assign`, { userId: w.noperm.userId });
});

describe('Project Manager role', () => {
  it('creates a project with its client, status, budget and team', async () => {
    const r = await w.noperm.api.post('/api/projects', {
      name: w.uniq('Delivery app'), client: 'FreshMart', status: 'AT_RISK', priority: 'HIGH', budget: 25000,
      startDate: day(0), dueDate: day(60), memberIds: [w.employee.employeeId],
    });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    project = idOf(r);
    expect(r.body.data).toMatchObject({ client: 'FreshMart', status: 'AT_RISK', budget: 25000, ownerEmployeeId: pmId, canEdit: true });
    expect([...r.body.data.memberIds].sort()).toEqual([pmId, w.employee.employeeId!].sort());
  });

  it('refuses values the project cannot hold', async () => {
    for (const body of [{ priority: 'low' }, { status: 'PAUSED' }, { budget: 10.5 }, { budget: -1 }, { progress: 101 }, { name: ' ' }, { dueDate: day(-5) }]) {
      expect((await patch(body)).status, JSON.stringify(body)).toBe(400);
    }
    const task = (body: object) => w.noperm.api.post('/api/tasks', { projectId: project, title: 'T', ...body });
    for (const body of [{ priority: 'low' }, { storyPoints: 1.5 }, { timeSpent: -1 }]) {
      expect((await task(body)).status, JSON.stringify(body)).toBe(400);
    }
  });

  it('moves a project only into a space of this workspace, and out again', async () => {
    const foreign = await db.space.create({ data: { workspaceId: w.wsB, name: 'Elsewhere' } as any });
    expect((await patch({ spaceId: foreign.id })).status).toBe(404);
    const space = idOf(await w.noperm.api.post('/api/spaces', { name: w.uniq('Clients') }));
    expect((await patch({ spaceId: space })).body.data.spaceId).toBe(space);
    expect((await patch({ spaceId: '' })).body.data.spaceId).toBeNull();
    expect((await w.noperm.api.patch(`/api/spaces/${space}`, { name: ' ' })).status).toBe(400);
    expect((await w.noperm.api.patch(`/api/spaces/${space}`, { name: 'Renamed' })).body.data.name).toBe('Renamed');
    expect((await w.noperm.api.del(`/api/spaces/${space}`)).status).toBe(403);
  });

  it('hands ownership to a member, who then cannot be removed', async () => {
    const stranger = await patch({ ownerEmployeeId: w.peer.employeeId });
    expect(stranger.status).toBe(400);
    expect(stranger.body.message).toBe('Add this person to the project before making them its owner');
    const r = await patch({ ownerEmployeeId: w.employee.employeeId });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.data.ownerEmployeeId).toBe(w.employee.employeeId);
    const roles = Object.fromEntries(r.body.data.members.map((m: any) => [m.employeeId, m.roleInProject]));
    expect(roles).toEqual({ [pmId]: 'member', [w.employee.employeeId!]: 'owner' });
    expect((await w.noperm.api.del(`/api/projects/${project}/members/${w.employee.employeeId}`)).status).toBe(400);
  });

  it('cannot delete projects', async () => {
    expect((await w.noperm.api.del(`/api/projects/${project}`)).status).toBe(403);
  });

  it('someone on a task reports status and time on it, and nothing else', async () => {
    const task = idOf(await w.noperm.api.post('/api/tasks', { projectId: project, title: 'Basket', assigneeIds: [w.peer.employeeId] }));
    const logged = await w.peer.api.patch(`/api/tasks/${task}`, { timeSpent: 90, status: 'IN_REVIEW' });
    expect(logged.status, JSON.stringify(logged.body)).toBe(200);
    expect(logged.body.data).toMatchObject({ timeSpent: 90, status: 'IN_REVIEW', columnId: 'col-review' });
    expect((await w.peer.api.patch(`/api/tasks/${task}`, { title: 'Mine' })).status).toBe(403);
  });

  it('a role that hides the budget neither reads nor sets it', async () => {
    const fields = { mode: 'exclude', list: ['budget'] };
    const role = idOf(await w.owner.api.post('/api/roles', {
      name: w.uniq('Coordinator'),
      permissions: ['view', 'create', 'edit'].map((a) => perm('projects', a, 'all', fields)),
    }));
    await db.roleAssignment.deleteMany({ where: { userId: w.manager.userId } });
    await w.owner.api.post(`/api/roles/${role}/assign`, { userId: w.manager.userId });
    const set = await w.manager.api.patch(`/api/projects/${project}`, { budget: 1 });
    expect(set.status).toBe(403);
    expect(set.body.message).toBe('Not permitted to edit: budget');
    const renamed = await w.manager.api.patch(`/api/projects/${project}`, { client: 'Other' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data).not.toHaveProperty('budget');
  });

  it('the directory leaves out people who have left, unless you may see their record', async () => {
    const { departmentId } = await db.employee.findUniqueOrThrow({ where: { id: w.employee.employeeId! }, select: { departmentId: true } });
    const leaver = await db.employee.create({
      data: {
        workspaceId: w.wsA, firstName: 'Gone', lastName: 'Away', email: `away-${w.run}@e2e.test`, phone: '+1 555 0198',
        departmentId, jobTitle: 'Tester', location: 'HQ', status: 'TERMINATED', startDate: new Date('2024-01-01'),
      },
    });
    const ids = async (api: typeof w.noperm.api) => rowsOf(await api.get('/api/employees?limit=200')).map((e: any) => e.id);
    const directory = await ids(w.noperm.api);
    expect(directory).toContain(w.peer.employeeId);
    expect(directory).not.toContain(leaver.id);
    expect(await ids(w.hr.api)).toContain(leaver.id);
  });

  it('benefit plans count only the enrolments you may see', async () => {
    const plan = idOf(await w.hr.api.post('/api/benefits', { name: w.uniq('Vision'), type: 'VISION', premium: 10 }));
    await w.hr.api.post('/api/benefit-enrollments', { benefitPlanId: plan, employeeId: w.peer.employeeId, effectiveDate: day(1) });
    const counted = async (api: typeof w.noperm.api) => rowsOf(await api.get('/api/benefits')).find((p: any) => p.id === plan).enrolledCount;
    expect(await counted(w.hr.api)).toBe(1);
    expect(await counted(w.noperm.api)).toBe(0);
  });
});
