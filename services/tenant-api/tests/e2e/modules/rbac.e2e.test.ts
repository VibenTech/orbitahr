/** Roles & Permissions — docs/modules/rbac.md */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, data, db, resetPermissionCache, type World } from '../harness';
import { idOf, rowsOf } from '../crud';

let w: World;
beforeAll(async () => { w = await setupWorld('rbac'); });

const perm = (module: string, action: string, scope = 'all') => ({ module, action, scope, fields: { mode: 'all', list: [] } });

describe('Role CRUD', () => {
  let roleId: string;

  it('lists the four system roles', async () => {
    const r = await w.hr.api.get('/api/roles');
    expect(r.status).toBe(200);
    const names = rowsOf(r).map((x) => x.name);
    for (const n of ['Super Admin', 'HR Manager', 'People Manager', 'Employee']) expect(names).toContain(n);
  });

  it('creates a custom role with permissions', async () => {
    const r = await w.owner.api.post('/api/roles', { name: w.uniq('Recruiter'), permissions: [perm('job', 'view'), perm('job', 'edit')] });
    expect(r.status).toBeLessThan(300);
    roleId = idOf(r);
    const got = await w.owner.api.get(`/api/roles/${roleId}`);
    expect(got.body.data.permissions.map((p: any) => `${p.module}:${p.action}`).sort()).toEqual(['job:edit', 'job:view']);
  });

  it('refuses a duplicate role name', async () => {
    const r = await w.owner.api.post('/api/roles', { name: w.uniq('Recruiter'), permissions: [] });
    expect(r.status).toBe(409);
  });

  it('rejects an unknown module, unknown action and invalid scope', async () => {
    for (const p of [perm('nope', 'view'), perm('job', 'explode'), perm('job', 'view', 'galaxy')]) {
      const r = await w.owner.api.post('/api/roles', { name: w.uniq(`Bad ${p.module}${p.action}${p.scope}`), permissions: [p] });
      expect(r.status, JSON.stringify(p)).toBe(400);
    }
  });

  it('time-clock only accepts the create action', async () => {
    const bad = await w.owner.api.post('/api/roles', { name: w.uniq('TC view'), permissions: [perm('time-clock', 'view', 'own')] });
    expect(bad.status).toBe(400);
    expect(bad.body.message).toContain('not available');
    const good = await w.owner.api.post('/api/roles', { name: w.uniq('TC create'), permissions: [perm('time-clock', 'create', 'own')] });
    expect(good.status).toBeLessThan(300);
  });

  it('duplicates a role', async () => {
    const r = await w.owner.api.post(`/api/roles/${roleId}/duplicate`);
    expect(r.status).toBeLessThan(300);
    expect(idOf(r)).not.toBe(roleId);
  });

  it('updates a role\'s permissions', async () => {
    const r = await w.owner.api.patch(`/api/roles/${roleId}`, { permissions: [perm('job', 'view')] });
    expect(r.status).toBeLessThan(300);
    const got = await w.owner.api.get(`/api/roles/${roleId}`);
    expect(got.body.data.permissions.length).toBe(1);
  });

  it('assigning a role changes what the user can do, immediately', async () => {
    expect((await w.noperm.api.get('/api/jobs')).status).toBe(403);
    expect((await w.owner.api.post(`/api/roles/${roleId}/assign`, { userId: w.noperm.userId })).status).toBeLessThan(300);
    expect((await w.noperm.api.get('/api/jobs')).status).toBe(200);
    expect((await w.noperm.api.post('/api/jobs', { title: 'x' })).status).toBe(403);
  });

  it('a user holds one active role — assigning another replaces it', async () => {
    const assignments = await db.roleAssignment.findMany({ where: { userId: w.noperm.userId } });
    expect(assignments.length).toBe(1);
    expect(assignments[0].roleId).toBe(roleId);
  });

  it('cannot delete a role that is still assigned', async () => {
    expect((await w.owner.api.del(`/api/roles/${roleId}`)).status).toBe(409);
  });

  it('unassigns and then deletes the role', async () => {
    expect((await w.owner.api.post('/api/roles/unassign', { userId: w.noperm.userId, roleId })).status).toBeLessThan(300);
    expect((await w.noperm.api.get('/api/jobs')).status).toBe(403);
    expect((await w.owner.api.del(`/api/roles/${roleId}`)).status).toBeLessThan(300);
    // restore the no-access role for later suites
    await db.roleAssignment.create({ data: { userId: w.noperm.userId, roleId: w.noAccessRoleId } });
    await resetPermissionCache();
  });

  it('system roles cannot be deleted', async () => {
    const r = await w.owner.api.del(`/api/roles/${w.roles.get('Employee')}`);
    expect([400, 403, 409]).toContain(r.status);
  });
});

describe('Privilege-escalation guards', () => {
  it('an HR Manager cannot mint a role with permissions they do not hold', async () => {
    const r = await w.hr.api.post('/api/roles', { name: w.uniq('Sneaky'), permissions: [perm('workspace', 'delete')] });
    expect(r.status).toBe(403);
  });
  it('an HR Manager cannot assign the Super Admin role', async () => {
    const r = await w.hr.api.post(`/api/roles/${w.roles.get('Super Admin')}/assign`, { userId: w.hr.userId });
    expect(r.status).toBe(403);
  });
  it('an HR Manager cannot edit the Super Admin role', async () => {
    const r = await w.hr.api.patch(`/api/roles/${w.roles.get('Super Admin')}`, { description: 'pwned' });
    expect(r.status).toBe(403);
  });
  it('nor get there by inheriting from, copying or assigning a stronger role', async () => {
    const admin = w.roles.get('Super Admin')!;
    const inherits = await w.hr.api.post('/api/roles', { name: w.uniq('Heir'), permissions: [], parentRoleId: admin });
    expect(inherits.status, JSON.stringify(inherits.body)).toBe(403);
    const plain = idOf(await w.hr.api.post('/api/roles', { name: w.uniq('Plain'), permissions: [perm('asset', 'view')] }));
    expect((await w.hr.api.patch(`/api/roles/${plain}`, { parentRoleId: admin })).status).toBe(403);
    expect((await w.hr.api.post(`/api/roles/${admin}/duplicate`, {})).status).toBe(403);

    const strong = idOf(await w.owner.api.post('/api/roles', { name: w.uniq('Strong'), permissions: [perm('settings', 'delete')] }));
    expect((await w.hr.api.post(`/api/roles/${strong}/assign`, { userId: w.peer.userId })).status).toBe(403);
    // the same rule on the employee form: the save goes through, the role does not
    const viaForm = await w.hr.api.patch(`/api/employees/${w.peer.employeeId}`, { roleId: strong });
    expect(viaForm.status).toBeLessThan(300);
    expect(viaForm.body.message).toMatch(/do not hold yourself/);
    expect(await db.roleAssignment.count({ where: { roleId: strong } })).toBe(0);
  });
  it('nor through a position', async () => {
    const position = idOf(await w.hr.api.post('/api/positions', { name: w.uniq('Backdoor') }));
    expect((await w.hr.api.put(`/api/positions/${position}/permissions`, { permissions: [perm('settings', 'delete')] })).status).toBe(403);
    expect((await w.hr.api.put(`/api/positions/${position}/permissions`, { permissions: [perm('asset', 'view')] })).status).toBeLessThan(300);
    // a position the owner made strong can't be handed out by HR either
    data(await w.owner.api.put(`/api/positions/${position}/permissions`, { permissions: [perm('settings', 'delete')] }));
    expect((await w.hr.api.patch(`/api/employees/${w.hr.employeeId}`, { positionId: position })).status).toBe(403);
    expect((await db.employee.findUnique({ where: { id: w.hr.employeeId } }))!.positionId).not.toBe(position);
  });
  it('nor by taking over or demoting a Super Admin', async () => {
    const boss = await db.user.create({ data: { email: `${w.uniq('boss').replace(/\W/g, '')}@e2e.test`, name: 'Second Boss', status: 'ACTIVE' } });
    await db.roleAssignment.create({ data: { userId: boss.id, roleId: w.roles.get('Super Admin')! } });
    const employee = await db.employee.create({
      data: { workspaceId: w.wsA, userId: boss.id, employeeNumber: w.uniq('SA'), firstName: 'Second', lastName: 'Boss', email: boss.email, phone: '1', departmentId: w.dept.sales, jobTitle: 'Owner', location: 'HQ', startDate: new Date() } as any,
    });
    expect((await w.hr.api.post(`/api/employees/${employee.id}/set-password`, { newPassword: crypto.randomUUID() })).status).toBe(403);
    expect((await w.hr.api.patch(`/api/employees/${employee.id}`, { email: 'mine@e2e.test' })).status).toBe(403);
    expect((await w.hr.api.post(`/api/roles/${w.roles.get('Employee')}/assign`, { userId: boss.id })).status).toBe(403);
    expect((await w.hr.api.post('/api/roles/unassign', { userId: boss.id, roleId: w.roles.get('Super Admin') })).status).toBe(403);
    // ordinary edits still work
    expect((await w.hr.api.patch(`/api/employees/${employee.id}`, { jobTitle: 'Founder' })).status).toBeLessThan(300);
  });
  it('the owner can do all of it, but a role cannot inherit in a circle or lose a parent in use', async () => {
    const copy = await w.owner.api.post(`/api/roles/${w.roles.get('Super Admin')}/duplicate`, {});
    expect(copy.status).toBeLessThan(300);
    const a = idOf(await w.owner.api.post('/api/roles', { name: w.uniq('A'), permissions: [perm('asset', 'view')] }));
    const b = idOf(await w.owner.api.post('/api/roles', { name: w.uniq('B'), permissions: [], parentRoleId: a }));
    expect((await w.owner.api.patch(`/api/roles/${a}`, { parentRoleId: b })).status).toBe(400);
    expect((await w.owner.api.patch(`/api/roles/${a}`, { parentRoleId: a })).status).toBe(400);
    expect((await w.owner.api.patch(`/api/roles/${a}`, { parentRoleId: 'missing' })).status).toBe(400);
    expect((await w.owner.api.del(`/api/roles/${a}`)).status).toBe(409);
  });
  it('the preview shows inherited rules and lets the position win, as enforcement does', async () => {
    const parent = idOf(await w.owner.api.post('/api/roles', { name: w.uniq('Parent'), permissions: [perm('asset', 'view'), perm('benefits', 'view')] }));
    const child = idOf(await w.owner.api.post('/api/roles', { name: w.uniq('Child'), permissions: [], parentRoleId: parent }));
    const position = idOf(await w.owner.api.post('/api/positions', { name: w.uniq('Clerk') }));
    data(await w.owner.api.put(`/api/positions/${position}/permissions`, { permissions: [{ ...perm('asset', 'view'), scope: 'own' }] }));
    const r = await w.owner.api.get(`/api/roles/preview?roleId=${child}&positionId=${position}`);
    const rules = r.body.data.permissions as { module: string; scope: string }[];
    expect(rules.map((p) => p.module).sort()).toEqual(['asset', 'benefits']);
    expect(rules.find((p) => p.module === 'asset')!.scope).toBe('own');
  });
  it('preview reports effective access for a user', async () => {
    const r = await w.hr.api.get('/api/roles/preview', undefined, { query: { userId: w.employee.userId } });
    expect(r.status).toBeLessThan(300);
  });
});

describe('Positions add (and DENY removes) permissions', () => {
  it('a position grant gives access; a position DENY takes it away', async () => {
    const pos = await w.owner.api.post('/api/positions', { name: w.uniq('Benefits clerk') });
    const posId = idOf(pos);
    await db.employee.update({ where: { id: w.noperm.employeeId }, data: { positionId: posId } });

    expect((await w.owner.api.put(`/api/positions/${posId}/permissions`, { permissions: [perm('benefits', 'view')] })).status).toBeLessThan(300);
    await resetPermissionCache();
    expect((await w.noperm.api.get('/api/benefits')).status).toBe(200);

    expect((await w.owner.api.put(`/api/positions/${posId}/permissions`, { permissions: [] })).status).toBeLessThan(300);
    await resetPermissionCache();
    expect((await w.noperm.api.get('/api/benefits')).status).toBe(403);

    await db.employee.update({ where: { id: w.noperm.employeeId }, data: { positionId: null } });
  });

  it('cannot delete a position that employees hold', async () => {
    const posId = idOf(await w.owner.api.post('/api/positions', { name: w.uniq('Held') }));
    await db.employee.update({ where: { id: w.peer.employeeId }, data: { positionId: posId } });
    expect((await w.owner.api.del(`/api/positions/${posId}`)).status).toBe(409);
    await db.employee.update({ where: { id: w.peer.employeeId }, data: { positionId: null } });
  });
});
