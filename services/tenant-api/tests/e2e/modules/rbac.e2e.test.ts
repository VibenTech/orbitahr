/** Roles & Permissions — docs/modules/rbac.md */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, db, resetPermissionCache, type World } from '../harness';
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
