/** Attendance + Time Clock — docs/modules/attendance.md, docs/modules/time-clock.md */
import { describe, it, expect, beforeAll } from 'bun:test';
import { setupWorld, db, grant, type World } from '../harness';
import { rowsOf, idOf } from '../crud';

let w: World;
beforeAll(async () => { w = await setupWorld('att'); });

describe('Time Clock permission split', () => {
  it('Employee, People Manager and HR Manager can punch; Super Admin cannot by default', async () => {
    for (const p of [w.employee, w.manager, w.hr]) {
      expect((await p.api.get('/api/attendance/today')).status, p.key).toBe(200);
    }
    // Super Admin bypasses API gates, but the default seed gives it no time-clock grant:
    const owner = await db.permission.findFirst({ where: { roleId: w.roles.get('Super Admin'), module: 'time_clock' as any } });
    expect(owner).toBeNull();
  });
  it('a member without time-clock:create cannot punch', async () => {
    expect((await w.noperm.api.post('/api/attendance/check-in', {})).status).toBe(403);
  });
  it('attendance:create alone no longer grants punching', async () => {
    const roleId = idOf(await w.owner.api.post('/api/roles', {
      name: w.uniq('Attendance clerk'),
      permissions: [{ module: 'attendance', action: 'create', scope: 'all', fields: { mode: 'all', list: [] } }],
    }));
    await w.owner.api.post(`/api/roles/${roleId}/assign`, { userId: w.noperm.userId });
    expect((await w.noperm.api.post('/api/attendance/check-in', {})).status).toBe(403);
    await db.roleAssignment.deleteMany({ where: { userId: w.noperm.userId } });
    await db.roleAssignment.create({ data: { userId: w.noperm.userId, roleId: w.noAccessRoleId } });
    await grant(w.noAccessRoleId, []);
  });
});

describe('Self-service punch flow', () => {
  it('today is empty before checking in', async () => {
    const r = await w.employee.api.get('/api/attendance/today');
    expect(r.body.data?.checkIn ?? null).toBeNull();
  });
  it('break and check-out are refused before check-in', async () => {
    expect((await w.employee.api.post('/api/attendance/break/start')).status).toBe(400);
    expect((await w.employee.api.post('/api/attendance/check-out', {})).status).toBe(400);
  });
  it('checks in once per day', async () => {
    const r = await w.employee.api.post('/api/attendance/check-in', {});
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(['PRESENT', 'LATE', 'present', 'late']).toContain(r.body.data.status);
    const again = await w.employee.api.post('/api/attendance/check-in', {});
    expect(again.status).toBe(400);
    expect(again.body.message).toMatch(/already checked in/i);
  });
  it('one open break at a time', async () => {
    expect((await w.employee.api.post('/api/attendance/break/start')).status).toBeLessThan(300);
    expect((await w.employee.api.post('/api/attendance/break/start')).status).toBe(400);
    expect((await w.employee.api.post('/api/attendance/break/end')).status).toBeLessThan(300);
    expect((await w.employee.api.post('/api/attendance/break/end')).status).toBe(400);
  });
  it('checks out once and the day shows both times', async () => {
    expect((await w.employee.api.post('/api/attendance/check-out', {})).status).toBeLessThan(300);
    expect((await w.employee.api.post('/api/attendance/check-out', {})).status).toBe(400);
    const today = (await w.employee.api.get('/api/attendance/today')).body.data;
    expect(today.checkIn).toBeTruthy();
    expect(today.checkOut).toBeTruthy();
  });
  it('rejects out-of-range coordinates', async () => {
    expect((await w.manager.api.post('/api/attendance/check-in', { latitude: 200, longitude: 0 })).status).toBe(400);
  });
});

describe('Attendance policy rules', () => {
  it('HR saves the clock-in rules and they round-trip', async () => {
    const r = await w.hr.api.put('/api/attendance/policy', { graceLateMinutes: 5, fullDayHours: 8, halfDayUnderHours: 4 });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    const got = await w.hr.api.get('/api/attendance/policy');
    expect(got.body.data.graceLateMinutes).toBe(5);
  });
  it('an employee cannot change the rules', async () => {
    expect((await w.employee.api.put('/api/attendance/policy', { graceLateMinutes: 120 })).status).toBe(403);
  });
  it('a disallowed punch source is refused', async () => {
    await w.hr.api.put('/api/attendance/policy', { allowedSources: ['BIOMETRIC'] });
    const r = await w.peer.api.post('/api/attendance/check-in', {});
    expect(r.status).toBe(400);
    expect(r.body.message).toMatch(/not allowed by your attendance policy/);
    await w.hr.api.put('/api/attendance/policy', { allowedSources: [] });
  });
  it('a geofenced policy requires location within the radius', async () => {
    await w.hr.api.put('/api/attendance/policy', { requireGeofence: true, officeLatitude: 51.5, officeLongitude: -0.12, geofenceRadiusM: 200 });
    const far = await w.peer.api.post('/api/attendance/check-in', { latitude: 48.85, longitude: 2.35 });
    expect(far.status).toBe(400);
    expect(far.body.message).toMatch(/from the office/);
    const near = await w.peer.api.post('/api/attendance/check-in', { latitude: 51.5001, longitude: -0.1201 });
    expect(near.status, JSON.stringify(near.body)).toBeLessThan(300);
    await w.hr.api.put('/api/attendance/policy', { requireGeofence: false, officeLatitude: null, officeLongitude: null, geofenceRadiusM: null });
  });
});

describe('Manual entries, derived metrics and row scope', () => {
  let entryId: string;
  it('HR records a full day for an employee; hours and status are derived', async () => {
    const r = await w.hr.api.post('/api/attendance', { employeeId: w.peer.employeeId, date: '2026-03-02', checkIn: '09:00', checkOut: '17:30', breakMinutes: 30 });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    entryId = idOf(r);
    const row = r.body.data;
    expect(Number(row.totalHours ?? row.hours)).toBeCloseTo(8, 1);
    expect(String(row.status).toUpperCase()).toBe('PRESENT');
  });
  it('a short day is a HALF_DAY', async () => {
    const r = await w.hr.api.post('/api/attendance', { employeeId: w.peer.employeeId, date: '2026-03-03', checkIn: '09:00', checkOut: '12:00' });
    expect(String(r.body.data.status).toUpperCase()).toBe('HALF_DAY');
  });
  it('an overnight shift counts the hours across midnight', async () => {
    const r = await w.hr.api.post('/api/attendance', { employeeId: w.peer.employeeId, date: '2026-03-04', checkIn: '22:00', checkOut: '06:00' });
    expect(Number(r.body.data.totalHours ?? r.body.data.hours)).toBeCloseTo(8, 1);
  });
  it('rejects an invalid time', async () => {
    expect((await w.hr.api.post('/api/attendance', { employeeId: w.peer.employeeId, date: '2026-03-05', checkIn: '25:99' })).status).toBe(400);
    for (const checkOut of ['9:99', '17', '1999-01-02T04:00:00.000Z']) {
      expect((await w.hr.api.post('/api/attendance', { employeeId: w.peer.employeeId, date: '2026-03-05', checkIn: '09:00', checkOut })).status, checkOut).toBe(400);
    }
  });
  it('an employee may record their own entry but not someone else\'s', async () => {
    expect((await w.employee.api.post('/api/attendance', { employeeId: w.employee.employeeId, date: '2026-03-06', checkIn: '09:00', checkOut: '17:00' })).status).toBeLessThan(300);
    expect((await w.employee.api.post('/api/attendance', { employeeId: w.peer.employeeId, date: '2026-03-06', checkIn: '09:00', checkOut: '17:00' })).status).toBe(403);
  });
  it('an employee only sees their own rows; the manager sees the team; HR sees all', async () => {
    const own = rowsOf(await w.employee.api.get('/api/attendance', undefined, { query: { limit: 500 } }));
    expect(own.every((r) => r.employeeId === w.employee.employeeId)).toBe(true);
    const team = rowsOf(await w.manager.api.get('/api/attendance', undefined, { query: { limit: 500 } }));
    expect(team.some((r) => r.employeeId === w.peer.employeeId)).toBe(false);
    expect(team.some((r) => r.employeeId === w.employee.employeeId)).toBe(true);
    const all = rowsOf(await w.hr.api.get('/api/attendance', undefined, { query: { limit: 500 } }));
    expect(all.some((r) => r.employeeId === w.peer.employeeId)).toBe(true);
  });
  it('an employee cannot read another employee\'s entry by id', async () => {
    expect([403, 404]).toContain((await w.employee.api.get(`/api/attendance/${entryId}`)).status);
  });
  it('the manager can approve a team member\'s entry but not an outsider\'s', async () => {
    const own = rowsOf(await w.hr.api.get('/api/attendance', undefined, { query: { employeeId: w.employee.employeeId } }))[0];
    const approved = await w.manager.api.patch(`/api/attendance/${own.id}`, { status: 'APPROVED' });
    expect(approved.status, JSON.stringify(approved.body)).toBeLessThan(300);
    expect(String(approved.body.data.approvalStatus).toUpperCase()).toBe('APPROVED');
    expect([403, 404]).toContain((await w.manager.api.patch(`/api/attendance/${entryId}`, { status: 'APPROVED' })).status);
  });
  it('a manager approval does not let them edit the record itself', async () => {
    const own = rowsOf(await w.hr.api.get('/api/attendance', undefined, { query: { employeeId: w.employee.employeeId } }))[0];
    expect((await w.manager.api.patch(`/api/attendance/${own.id}`, { status: 'ABSENT' })).status).toBe(403);
  });
  it('exports CSV of the visible rows', async () => {
    const r = await w.hr.api.get('/api/attendance/export');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toMatch(/csv/);
    expect(r.text.split('\n').length).toBeGreaterThan(1);
  });
  it('another workspace cannot see or delete the entry', async () => {
    expect(rowsOf(await w.outsider.api.get('/api/attendance')).some((r) => r.id === entryId)).toBe(false);
    expect([403, 404]).toContain((await w.outsider.api.get(`/api/attendance/${entryId}`)).status);
  });
  it('only delete holders can delete; Super Admin can', async () => {
    expect((await w.hr.api.del(`/api/attendance/${entryId}`)).status).toBe(403);
    expect((await w.owner.api.del(`/api/attendance/${entryId}`)).status).toBeLessThan(300);
  });
});

describe('Dashboard counts for a manager', () => {
  const summary = async () => (await w.manager.api.get('/api/dashboard/summary')).body.data;

  it('someone with a half day turned up; they are not absent', async () => {
    // The employee punched in and out above, so the day is a half day.
    const row = await db.attendance.findFirstOrThrow({ where: { employeeId: w.employee.employeeId }, orderBy: { date: 'desc' } });
    expect(row.status).toBe('HALF_DAY');
    const a = (await summary()).attendanceToday;
    expect(a.present + a.late).toBe(1);
    expect(a.absent).toBe(a.scheduled - 1);
  });

  it('pending approvals leave out the manager\'s own requests and count encashment', async () => {
    const before = (await summary()).approvals;
    const workspaceId = (await db.employee.findUniqueOrThrow({ where: { id: w.manager.employeeId } })).workspaceId;
    const leaveType = await db.leaveType.create({ data: { code: `DASH${w.run}`.slice(0, 40), name: w.uniq('Dashboard leave') } });
    const leave = (employeeId: string, status: 'PENDING_MANAGER' | 'PENDING_HR') => ({
      workspaceId, employeeId, leaveTypeId: leaveType.id, status, days: 1,
      startDate: new Date('2031-03-03'), endDate: new Date('2031-03-03'),
    });
    await db.leaveRequest.createMany({
      data: [
        leave(w.manager.employeeId, 'PENDING_MANAGER'), // their own, so not theirs to decide
        leave(w.employee.employeeId, 'PENDING_HR'), // already past them
        leave(w.employee.employeeId, 'PENDING_MANAGER'),
      ],
    });
    await db.leaveEncashment.create({
      data: { workspaceId, employeeId: w.employee.employeeId, leaveTypeId: leaveType.id, days: 1, ratePerDay: 100, amount: 100 },
    });
    const after = (await summary()).approvals;
    expect(after.leave).toBe(before.leave + 1);
    expect(after.encashment).toBe(before.encashment + 1);
    expect(after.total).toBe(before.total + 2);
    await db.leaveRequest.deleteMany({ where: { leaveTypeId: leaveType.id } });
    await db.leaveEncashment.deleteMany({ where: { leaveTypeId: leaveType.id } });
  });
});
