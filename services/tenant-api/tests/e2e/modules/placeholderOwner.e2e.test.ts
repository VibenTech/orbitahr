/**
 * The stand-in employee record every workspace's admin login is created with:
 * it must not pass for a member of staff, until it describes a real one.
 */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, db, data, type World } from '../harness';
import { rowsOf } from '../crud';

let w: World;
let ownerId: string;
const DEPARTMENT = 'Workspace Owners';

const listed = async () => rowsOf(await w.hr.api.get('/api/employees?limit=100')).some((e) => e.id === ownerId);
const departments = async () => rowsOf(await w.hr.api.get('/api/departments')).map((d) => d.name);
const headcounts = async () => {
  const [dashboard, analytics, workforce, employees] = await Promise.all(
    ['/api/dashboard/summary', '/api/analytics/summary', '/api/workforce/overview', '/api/employees?limit=100'].map((p) => w.hr.api.get(p)),
  );
  return {
    dashboard: data(dashboard!).attendanceToday.scheduled,
    analytics: data(analytics!).kpis.headcount.value,
    workforce: data(workforce!).currentHeadcount,
    employees: rowsOf(employees!).length,
  };
};
const all = (n: number) => ({ dashboard: n, analytics: n, workforce: n, employees: n });

beforeAll(async () => {
  w = await setupWorld('owner');
  ownerId = w.owner.employeeId;
  const dept = await db.department.create({ data: { workspaceId: w.wsA, name: DEPARTMENT } });
  await db.employee.update({
    where: { id: ownerId },
    data: { firstName: 'Workspace', lastName: 'Owner', jobTitle: 'Workspace Owner', employeeNumber: 'OWNER-001', departmentId: dept.id, phone: 'Not provided' },
  });
});

describe('The admin login is not a member of staff', () => {
  it('it is left out of people lists, departments and every headcount', async () => {
    expect(await listed()).toBe(false);
    expect(await departments()).not.toContain(DEPARTMENT);
    expect(await headcounts()).toEqual(all(5));
    const charts = JSON.stringify([
      data(await w.hr.api.get('/api/dashboard/summary')).departments,
      data(await w.hr.api.get('/api/analytics/summary')).departments,
    ]);
    expect(charts).not.toContain(DEPARTMENT);
  });

  it('the login itself keeps working, and is told it is not listed', async () => {
    expect(data(await w.owner.api.get('/api/auth/profile')).isPlaceholderOwner).toBe(true);
    expect((await w.owner.api.get(`/api/employees/${ownerId}`)).status).toBe(200);
    expect((await w.owner.api.get('/api/roles')).status).toBe(200);
    expect(data(await w.hr.api.get('/api/auth/profile')).isPlaceholderOwner).toBe(false);
  });

  it('someone who reports to it, or a salary, makes it real', async () => {
    await db.employee.update({ where: { id: w.peer.employeeId }, data: { managerId: ownerId } });
    expect(await listed()).toBe(true);
    await db.employee.update({ where: { id: w.peer.employeeId }, data: { managerId: null } });
    expect(await listed()).toBe(false);
    const pay = await db.employeeCompensation.create({ data: { workspaceId: w.wsA, employeeId: ownerId, baseSalary: 100, payFrequency: 'MONTHLY', effectiveFrom: new Date('2024-01-01') } as any });
    expect(await listed()).toBe(true);
    await db.employeeCompensation.delete({ where: { id: pay.id } });
  });

  it('a person with the same title but their own staff number is listed', async () => {
    for (const employeeNumber of ['EMP-777', null]) {
      await db.employee.update({ where: { id: w.peer.employeeId }, data: { jobTitle: 'Workspace Owner', employeeNumber } });
      expect(rowsOf(await w.hr.api.get('/api/employees?limit=100')).some((e) => e.id === w.peer.employeeId)).toBe(true);
    }
  });

  it('with a real job title it is listed and counted everywhere', async () => {
    const r = await w.owner.api.patch(`/api/employees/${ownerId}`, { firstName: 'Amna', lastName: 'Raza', jobTitle: 'Founder', departmentId: w.dept.sales });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(await listed()).toBe(true);
    expect(await headcounts()).toEqual(all(6));
    expect(await departments()).not.toContain(DEPARTMENT);
    expect(data(await w.owner.api.get('/api/auth/profile')).isPlaceholderOwner).toBe(false);
  });
});
