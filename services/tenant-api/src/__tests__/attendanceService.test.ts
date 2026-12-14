// AttendanceService unit tests — each block pins a defect found in the
// Attendance production audit, so a regression fails loudly.
import { afterEach, describe, it, expect, mock, setSystemTime } from 'bun:test';
import { AttendanceService, recomputeMetrics } from '../services/attendanceService';

const WORKSPACE = 'ws-1';
const EMPLOYEE = 'emp-1';

function attendanceRecord(overrides: Record<string, any> = {}) {
  return {
    id: 'att-1',
    workspaceId: WORKSPACE,
    employeeId: EMPLOYEE,
    employee: { id: EMPLOYEE, firstName: 'Sarah', lastName: 'Chen', departmentId: 'd1', department: { name: 'Engineering' } },
    date: new Date('2026-07-14T00:00:00Z'),
    checkIn: null,
    checkOut: null,
    breakMinutes: 0,
    totalHours: 0,
    regularHours: 0,
    overtimeHours: 0,
    status: 'PRESENT',
    source: 'WEB',
    approvalStatus: 'PENDING',
    isLate: false,
    isEarly: false,
    isHalfDay: false,
    isOvertime: false,
    isWeekend: false,
    isHoliday: false,
    isRemote: false,
    lateMinutes: 0,
    earlyMinutes: 0,
    notes: null,
    createdAt: new Date('2026-07-14T00:00:00Z'),
    updatedAt: new Date('2026-07-14T00:00:00Z'),
    deletedAt: null,
    ...overrides,
  };
}

function makeDb(overrides: Record<string, any> = {}) {
  const db: any = {
    attendance: {
      findFirst: mock(async () => null),
      findMany: mock(async () => []),
      findUnique: mock(async () => null),
      findUniqueOrThrow: mock(async () => attendanceRecord()),
      count: mock(async () => 0),
      create: mock(async ({ data }: any) => attendanceRecord(data)),
      update: mock(async ({ data }: any) => attendanceRecord(data)),
      upsert: mock(async ({ create }: any) => attendanceRecord(create)),
      updateMany: mock(async () => ({ count: 0 })),
    },
    punchEvent: {
      create: mock(async ({ data }: any) => data),
      findFirst: mock(async () => null),
    },
    workspace: { findUnique: mock(async () => ({ timezone: null })) },
    tenantConfig: { findFirst: mock(async () => ({ timezone: 'UTC' })) },
    attendancePolicy: { findFirst: mock(async () => null) },
    scheduleAssignment: { findFirst: mock(async () => null) },
    holiday: { findFirst: mock(async () => null) },
    employee: { findFirst: mock(async () => ({ id: EMPLOYEE })) },
    ...overrides,
  };
  db.$transaction = mock(async (fn: any) => fn(db));
  return db;
}

const service = new AttendanceService();

describe('recomputeMetrics — derived hours', () => {
  it('subtracts break minutes from worked hours', () => {
    const m = recomputeMetrics(
      new Date('2026-07-14T09:00:00Z'),
      new Date('2026-07-14T18:00:00Z'),
      60,
      null,
    );
    expect(m.totalHours).toBe(8);
    expect(m.overtimeHours).toBe(0);
    expect(m.isOvertime).toBe(false);
  });

  it('handles a midnight-crossing night shift instead of collapsing it to zero', () => {
    // In at 22:00, out at 06:00 the next morning → 8 hours, not 0.
    const m = recomputeMetrics(
      new Date('2026-07-14T22:00:00Z'),
      new Date('2026-07-14T06:00:00Z'),
      0,
      null,
    );
    expect(m.totalHours).toBe(8);
  });

  it('flags overtime past the policy full day', () => {
    const m = recomputeMetrics(
      new Date('2026-07-14T09:00:00Z'),
      new Date('2026-07-14T20:00:00Z'),
      0,
      { fullDayHours: 8, halfDayUnderHours: 4 },
    );
    expect(m.totalHours).toBe(11);
    expect(m.regularHours).toBe(8);
    expect(m.overtimeHours).toBe(3);
    expect(m.isOvertime).toBe(true);
  });

  it('uses the configured overtime threshold and multiplier', () => {
    const metrics = recomputeMetrics(new Date('2026-07-14T09:00:00Z'), new Date('2026-07-14T20:00:00Z'), 0,
      { fullDayHours: 8, overtimeTriggerHours: 9, overtimeMultiplier: 1.5 });
    expect(metrics.overtimeHours).toBe(3);
    expect(metrics.isOvertime).toBe(true);
  });

  it('flags a half day under the policy threshold', () => {
    const m = recomputeMetrics(
      new Date('2026-07-14T09:00:00Z'),
      new Date('2026-07-14T12:00:00Z'),
      0,
      { fullDayHours: 8, halfDayUnderHours: 4 },
    );
    expect(m.isHalfDay).toBe(true);
  });

  it('is zero when the day is still open', () => {
    const m = recomputeMetrics(new Date('2026-07-14T09:00:00Z'), null, 0, null);
    expect(m).toMatchObject({ totalHours: 0, regularHours: 0, overtimeHours: 0 });
  });
});

describe('AttendanceService.checkIn', () => {
  it('does not treat a soft-deleted record as an existing check-in', async () => {
    const db = makeDb();
    // A soft-deleted row still occupies the [employeeId, date] slot. Reading it
    // as real used to lock the employee out with "Already checked in today".
    db.attendance.findFirst = mock(async ({ where }: any) =>
      where.deletedAt === null ? null : attendanceRecord({ deletedAt: new Date(), checkIn: new Date() }),
    );

    await service.checkIn(EMPLOYEE, WORKSPACE, db);

    expect(db.attendance.upsert).toHaveBeenCalledTimes(1);
    // The revived slot must come back as a live record.
    expect(db.attendance.upsert.mock.calls[0]![0].update.deletedAt).toBeNull();
  });

  it('rejects a second check-in on the same day', async () => {
    const db = makeDb();
    db.attendance.findFirst = mock(async () => attendanceRecord({ checkIn: new Date() }));
    await expect(service.checkIn(EMPLOYEE, WORKSPACE, db)).rejects.toThrow('Already checked in today');
  });

  it('writes the punch and the summary in one transaction', async () => {
    const db = makeDb();
    await service.checkIn(EMPLOYEE, WORKSPACE, db);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.punchEvent.create).toHaveBeenCalledTimes(1);
  });

  it('rejects a source the policy does not allow', async () => {
    const db = makeDb();
    db.attendancePolicy.findFirst = mock(async () => ({
      allowedSources: ['BIOMETRIC'], requireGeofence: false, weekendDays: 'sat,sun',
    }));
    await expect(service.checkIn(EMPLOYEE, WORKSPACE, db, { source: 'WEB' })).rejects.toThrow(
      /not allowed by your attendance policy/,
    );
  });

  it('refuses a geofenced check-in with unusable coordinates', async () => {
    const db = makeDb();
    db.attendancePolicy.findFirst = mock(async () => ({
      allowedSources: [], requireGeofence: true, weekendDays: 'sat,sun',
      officeLatitude: 37.77, officeLongitude: -122.41, geofenceRadiusM: 100,
    }));
    // NaN would sail through haversine and compare false against the radius,
    // silently letting an off-site punch past the geofence.
    await expect(
      service.checkIn(EMPLOYEE, WORKSPACE, db, { latitude: Number.NaN, longitude: -122.41 }),
    ).rejects.toThrow(/valid location is required/i);

    await expect(
      service.checkIn(EMPLOYEE, WORKSPACE, db, { latitude: 999, longitude: -122.41 }),
    ).rejects.toThrow(/valid location is required/i);
  });

  it('rejects a check-in outside the geofence radius', async () => {
    const db = makeDb();
    db.attendancePolicy.findFirst = mock(async () => ({
      allowedSources: [], requireGeofence: true, weekendDays: 'sat,sun',
      officeLatitude: 37.7749, officeLongitude: -122.4194, geofenceRadiusM: 100,
    }));
    // ~1km away.
    await expect(
      service.checkIn(EMPLOYEE, WORKSPACE, db, { latitude: 37.7839, longitude: -122.4194 }),
    ).rejects.toThrow(/from the office/);
  });
});

describe('AttendanceService.checkOut', () => {
  it('closes yesterday\'s open night shift instead of demanding a fresh check-in', async () => {
    const db = makeDb();
    const yesterday = new Date();
    yesterday.setUTCHours(0, 0, 0, 0);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    db.attendance.findFirst = mock(async ({ where }: any) => {
      // Nothing for today; yesterday has an open check-in at 22:00.
      if (where.date?.getTime?.() === yesterday.getTime()) {
        return attendanceRecord({ date: yesterday, checkIn: new Date(yesterday.getTime() + 22 * 3_600_000), checkOut: null });
      }
      return null;
    });

    await service.checkOut(EMPLOYEE, WORKSPACE, db);
    expect(db.attendance.update).toHaveBeenCalledTimes(1);
  });

  it('refuses to check out without a check-in', async () => {
    const db = makeDb();
    await expect(service.checkOut(EMPLOYEE, WORKSPACE, db)).rejects.toThrow('Check in before checking out');
  });
});

describe('AttendanceService breaks', () => {
  it('refuses to start a second break while one is open', async () => {
    const db = makeDb();
    db.attendance.findFirst = mock(async () => attendanceRecord({ checkIn: new Date() }));
    db.punchEvent.findFirst = mock(async () => ({ punchType: 'BREAK_START' }));
    await expect(service.startBreak(EMPLOYEE, WORKSPACE, db)).rejects.toThrow('already on a break');
  });

  it('refuses to end a break that was never started', async () => {
    const db = makeDb();
    db.attendance.findFirst = mock(async () => attendanceRecord({ checkIn: new Date() }));
    db.punchEvent.findFirst = mock(async () => null);
    await expect(service.endBreak(EMPLOYEE, WORKSPACE, db)).rejects.toThrow('not currently on a break');
  });

  it('re-derives total hours when a break ends after check-out', async () => {
    const db = makeDb();
    const checkIn = new Date('2026-07-14T09:00:00Z');
    const checkOut = new Date('2026-07-14T18:00:00Z');
    db.attendance.findFirst = mock(async () => attendanceRecord({ checkIn, checkOut, breakMinutes: 0 }));
    // An open break started 30 minutes ago.
    const start = new Date(Date.now() - 30 * 60_000);
    db.punchEvent.findFirst = mock(async ({ where }: any) =>
      where.punchType === 'BREAK_START'
        ? { punchType: 'BREAK_START', punchTime: start }
        : { punchType: 'BREAK_START' },
    );

    await service.endBreak(EMPLOYEE, WORKSPACE, db);

    const { data } = db.attendance.update.mock.calls[0]![0];
    expect(data.breakMinutes).toBe(30);
    // 9h gross − 30m break = 8.5h. Without the fix this stayed at the stale 9h.
    expect(data.totalHours).toBeCloseTo(8.5, 5);
  });
});

describe('AttendanceService.create — manual entry', () => {
  it('rejects a malformed time instead of handing Invalid Date to the DB', async () => {
    const db = makeDb();
    await expect(
      service.create({ employeeId: EMPLOYEE, date: '2026-07-14', checkIn: '25:99' }, WORKSPACE, db),
    ).rejects.toThrow(/not a valid time/);
  });

  it('treats a check-out before the check-in as an overnight shift', async () => {
    const db = makeDb();
    await service.create(
      { employeeId: EMPLOYEE, date: '2026-07-14', checkIn: '22:00', checkOut: '06:00' },
      WORKSPACE,
      db,
    );
    const { create } = db.attendance.upsert.mock.calls[0]![0];
    expect(create.totalHours).toBe(8);
  });

  it('revives a soft-deleted day rather than leaving the entry hidden', async () => {
    const db = makeDb();
    await service.create({ employeeId: EMPLOYEE, date: '2026-07-14', checkIn: '09:00' }, WORKSPACE, db);
    expect(db.attendance.upsert.mock.calls[0]![0].update.deletedAt).toBeNull();
  });

  it('rejects negative break minutes', async () => {
    const db = makeDb();
    await expect(
      service.create({ employeeId: EMPLOYEE, date: '2026-07-14', breakMinutes: -30 }, WORKSPACE, db),
    ).rejects.toThrow(/non-negative/);
  });
});

describe('AttendanceService.update', () => {
  it('recomputes hours when break minutes change on a closed day', async () => {
    const db = makeDb();
    db.attendance.findFirst = mock(async () =>
      attendanceRecord({
        checkIn: new Date('2026-07-14T09:00:00Z'),
        checkOut: new Date('2026-07-14T17:00:00Z'),
        breakMinutes: 0,
      }),
    );

    await service.update('att-1', { breakMinutes: 60 }, WORKSPACE, db);

    const { data } = db.attendance.update.mock.calls[0]![0];
    expect(data.totalHours).toBe(7); // 8h gross − 1h break
  });

  it('rejects an invalid check-in time', async () => {
    const db = makeDb();
    db.attendance.findFirst = mock(async () => attendanceRecord());
    await expect(service.update('att-1', { checkIn: 'lunchtime' }, WORKSPACE, db)).rejects.toThrow(
      /not a valid time/,
    );
  });
});

describe('Workspace timezone — the day and lateness follow the office clock', () => {
  afterEach(() => { setSystemTime(); });
  const inKarachi = () => makeDb({ workspace: { findUnique: mock(async () => ({ timezone: 'Asia/Karachi' })) } });
  const punchAt = async (iso: string, db = inKarachi()) => {
    setSystemTime(new Date(iso));
    await service.checkIn(EMPLOYEE, WORKSPACE, db);
    return db.attendance.upsert.mock.calls[0]![0].create;
  };

  it('marks an 11:00 arrival for a 09:00 shift late, though it is only 06:00 UTC', async () => {
    const row = await punchAt('2026-07-14T06:00:00Z');
    expect(row).toMatchObject({ status: 'LATE', lateMinutes: 110, date: new Date('2026-07-14T00:00:00Z') });
  });

  it('treats a 09:05 arrival as on time', async () => {
    expect(await punchAt('2026-07-14T04:05:00Z')).toMatchObject({ status: 'PRESENT', lateMinutes: 0 });
  });

  it('files an early-morning punch under the local day, not the UTC one', async () => {
    // 02:00 on Wednesday the 15th in Karachi is still the 14th in UTC.
    expect((await punchAt('2026-07-14T21:00:00Z')).date).toEqual(new Date('2026-07-15T00:00:00Z'));
  });

  it('falls back to the company timezone when the workspace has none', async () => {
    const db = makeDb({ tenantConfig: { findFirst: mock(async () => ({ timezone: 'Asia/Karachi' })) } });
    expect((await punchAt('2026-07-14T06:00:00Z', db)).lateMinutes).toBe(110);
  });

  it('reads a manual HH:mm entry as office time, through a clock change', async () => {
    const db = makeDb({ workspace: { findUnique: mock(async () => ({ timezone: 'America/New_York' })) } });
    await service.create({ employeeId: EMPLOYEE, date: '2026-07-14', checkIn: '09:00', checkOut: '17:00' }, WORKSPACE, db);
    await service.create({ employeeId: EMPLOYEE, date: '2026-12-14', checkIn: '09:00', checkOut: '17:00' }, WORKSPACE, db);
    const [summer, winter] = db.attendance.upsert.mock.calls.map((c: any) => c[0].create);
    expect(summer.checkIn).toEqual(new Date('2026-07-14T13:00:00Z'));
    expect(winter.checkIn).toEqual(new Date('2026-12-14T14:00:00Z'));
    expect(summer.totalHours).toBe(8);
  });
});

describe('AttendanceService.list', () => {
  it('returns pagination metadata rather than silently truncating', async () => {
    const db = makeDb();
    db.attendance.count = mock(async () => 1300);
    db.attendance.findMany = mock(async () => [attendanceRecord()]);

    const result = await service.list(
      { page: 2, limit: 500 },
      { employeeId: null, departmentId: null, scope: 'all' },
      WORKSPACE,
      db,
    );

    expect(result.pagination).toEqual({ page: 2, limit: 500, total: 1300, totalPages: 3 });
    expect(db.attendance.findMany.mock.calls[0]![0].skip).toBe(500);
  });

  it('narrows rows to the viewer under "own" scope', async () => {
    const db = makeDb();
    await service.list({}, { employeeId: 'emp-7', departmentId: null, scope: 'own' }, WORKSPACE, db);
    // Ownership scope lives in where.AND so a caller-supplied ?employeeId= cannot
    // overwrite it (C-1 IDOR fix), rather than directly on where.employeeId.
    expect(db.attendance.findMany.mock.calls[0]![0].where.AND?.[0]?.employeeId).toBe('emp-7');
  });
});
