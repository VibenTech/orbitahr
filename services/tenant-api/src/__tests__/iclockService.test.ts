// iClock / ZKTeco ADMS ingestion tests.
//
// The protocol is unforgiving: a device that doesn't get the ACK it expects
// resends its entire buffer forever. These tests pin the parsing rules and the
// "never throw on one bad row" contract that keeps that from happening.
import { describe, it, expect, mock } from 'bun:test';
import { IclockService, parseAttlog } from '../services/iclockService';

const DEVICE: any = {
  id: 'dev-1',
  workspaceId: 'ws-1',
  serialNumber: 'ZK123456',
  isActive: true,
};

function makeDb(overrides: Record<string, any> = {}) {
  const db: any = {
    punchEvent: {
      // Batched dedup: no previously-seen rawLogIds by default.
      findMany: mock(async () => []),
      create: mock(async ({ data }: any) => ({ id: 'pe-1', ...data })),
    },
    employee: {
      // Batched PIN→employee lookup: echo each queried biometricId back to emp-1.
      findMany: mock(async ({ where }: any) =>
        (where?.biometricId?.in ?? []).map((bid: string) => ({ id: 'emp-1', biometricId: bid })),
      ),
    },
    attendance: {
      findFirst: mock(async () => null),
      upsert: mock(async ({ create }: any) => ({ id: 'att-1', ...create })),
    },
    workspace: { findUnique: mock(async () => ({ timezone: null })) },
    tenantConfig: { findFirst: mock(async () => ({ timezone: 'UTC' })) },
    attendancePolicy: { findFirst: mock(async () => null) },
    biometricDevice: { update: mock(async () => DEVICE) },
    deviceCommand: {
      findMany: mock(async () => []),
      findFirst: mock(async () => null),
      update: mock(async () => ({})),
      updateMany: mock(async () => ({ count: 0 })),
    },
    ...overrides,
  };
  db.$transaction = mock(async (fn: any) => fn(db));
  return db;
}

const service = new IclockService();

describe('parseAttlog', () => {
  it('parses a tab-separated punch batch', () => {
    const body = [
      '1001\t2026-07-14 09:01:33\t0\t1\t0\t0',
      '1002\t2026-07-14 17:35:02\t1\t15\t0\t0',
    ].join('\n');

    const { punches, invalid } = parseAttlog(body);

    expect(invalid).toBe(0);
    expect(punches).toHaveLength(2);
    expect(punches[0]).toMatchObject({
      pin: '1001',
      punchType: 'CHECK_IN',
      punchMethod: 'FINGERPRINT',
    });
    expect(punches[0]!.punchTime.toISOString()).toBe('2026-07-14T09:01:33.000Z');
    // status 1 = check-out, verify 15 = face
    expect(punches[1]).toMatchObject({ punchType: 'CHECK_OUT', punchMethod: 'FACE' });
  });

  it('maps break and overtime status codes', () => {
    const { punches } = parseAttlog(
      [
        '1\t2026-07-14 12:00:00\t2\t1',
        '1\t2026-07-14 12:30:00\t3\t1',
        '1\t2026-07-14 18:00:00\t4\t1',
        '1\t2026-07-14 21:00:00\t5\t1',
      ].join('\n'),
    );
    expect(punches.map((p) => p.punchType)).toEqual([
      'BREAK_START', 'BREAK_END', 'CHECK_IN', 'CHECK_OUT',
    ]);
  });

  it('skips malformed rows without discarding the good ones', () => {
    const { punches, invalid } = parseAttlog(
      [
        '1001\t2026-07-14 09:00:00\t0\t1',
        'garbage-line-with-no-tabs',
        '1002\tnot-a-date\t0\t1',
        '',
        '1003\t2026-07-14 09:05:00\t0\t1',
      ].join('\n'),
    );

    expect(punches.map((p) => p.pin)).toEqual(['1001', '1003']);
    expect(invalid).toBe(2);
  });

  it('gives each punch a stable per-device dedupe key', () => {
    const a = parseAttlog('1001\t2026-07-14 09:00:00\t0\t1').punches[0]!;
    const b = parseAttlog('1001\t2026-07-14 09:00:00\t0\t1').punches[0]!;
    expect(a.rawLogId).toBe(b.rawLogId);
  });
});

describe('IclockService.ingestPunches', () => {
  const punch = (pin: string, iso: string, type: any = 'CHECK_IN') => ({
    pin,
    punchTime: new Date(iso),
    punchType: type,
    punchMethod: 'FINGERPRINT' as const,
    rawLogId: `${pin}:${iso}:0`,
  });

  it('maps the device PIN to an employee via biometricId and folds into attendance', async () => {
    const db = makeDb();
    const report = await service.ingestPunches(DEVICE, [punch('1001', '2026-07-14T09:00:00.000Z')], 0, db);

    expect(report.created).toBe(1);
    expect(db.employee.findMany.mock.calls[0]![0].where).toMatchObject({
      workspaceId: 'ws-1',
      biometricId: { in: ['1001'] },
    });
    expect(db.attendance.upsert).toHaveBeenCalledTimes(1);
    expect(db.punchEvent.create.mock.calls[0]![0].data).toMatchObject({
      source: 'BIOMETRIC',
      punchState: 'MATCHED',
      employeeId: 'emp-1',
    });
  });

  it('skips a punch it has already ingested — devices resend their buffer', async () => {
    const db = makeDb();
    // The rawLogId this punch will carry is already present in the store.
    db.punchEvent.findMany = mock(async ({ where }: any) =>
      (where?.rawLogId?.in ?? []).map((rawLogId: string) => ({ rawLogId })),
    );

    const report = await service.ingestPunches(DEVICE, [punch('1001', '2026-07-14T09:00:00.000Z')], 0, db);

    expect(report).toMatchObject({ created: 0, duplicates: 1 });
    expect(db.attendance.upsert).not.toHaveBeenCalled();
  });

  it('keeps an unmatched punch rather than dropping someone\'s working day', async () => {
    const db = makeDb();
    db.employee.findMany = mock(async () => []); // no employee matches the PIN

    const report = await service.ingestPunches(DEVICE, [punch('9999', '2026-07-14T09:00:00.000Z')], 0, db);

    expect(report).toMatchObject({ created: 0, unmatched: 1 });
    expect(db.punchEvent.create.mock.calls[0]![0].data).toMatchObject({
      punchState: 'UNMATCHED',
      employeeId: null,
    });
  });

  it('does not let one failing row abort the batch', async () => {
    const db = makeDb();
    // Per-row failure now surfaces on the write path (applyPunch → punchEvent.create),
    // which is inside the loop's try/catch — the batched lookups are bulk reads.
    let call = 0;
    db.punchEvent.create = mock(async ({ data }: any) => {
      call += 1;
      if (call === 1) throw new Error('transient DB blip');
      return { id: 'pe-1', ...data };
    });

    const report = await service.ingestPunches(
      DEVICE,
      [punch('1001', '2026-07-14T09:00:00.000Z'), punch('1002', '2026-07-14T09:05:00.000Z')],
      0,
      db,
    );

    // First row failed, second still landed — otherwise the device would retry
    // the whole buffer forever and neither punch would ever stick.
    expect(report.invalid).toBe(1);
    expect(report.created).toBe(1);
  });

  it('keeps the earliest check-in and the latest check-out of the day', async () => {
    const db = makeDb();
    db.attendance.findFirst = mock(async () => ({
      id: 'att-1',
      checkIn: new Date('2026-07-14T09:00:00.000Z'),
      checkOut: new Date('2026-07-14T17:00:00.000Z'),
      breakMinutes: 0,
    }));

    // A later badge-in must not push the start time forward.
    await service.ingestPunches(DEVICE, [punch('1001', '2026-07-14T09:30:00.000Z', 'CHECK_IN')], 0, db);
    expect(db.attendance.upsert.mock.calls[0]![0].update.checkIn).toEqual(
      new Date('2026-07-14T09:00:00.000Z'),
    );

    // An earlier badge-out must not pull the end time backward.
    const db2 = makeDb();
    db2.attendance.findFirst = mock(async () => ({
      id: 'att-1',
      checkIn: new Date('2026-07-14T09:00:00.000Z'),
      checkOut: new Date('2026-07-14T17:00:00.000Z'),
      breakMinutes: 0,
    }));
    await service.ingestPunches(DEVICE, [punch('1001', '2026-07-14T16:00:00.000Z', 'CHECK_OUT')], 0, db2);
    expect(db2.attendance.upsert.mock.calls[0]![0].update.checkOut).toEqual(
      new Date('2026-07-14T17:00:00.000Z'),
    );
  });

  it('derives hours on the attendance summary from the punches', async () => {
    const db = makeDb();
    db.attendance.findFirst = mock(async () => ({
      id: 'att-1',
      checkIn: new Date('2026-07-14T09:00:00.000Z'),
      checkOut: null,
      breakMinutes: 0,
    }));

    await service.ingestPunches(DEVICE, [punch('1001', '2026-07-14T18:00:00.000Z', 'CHECK_OUT')], 0, db);

    expect(db.attendance.upsert.mock.calls[0]![0].update.totalHours).toBe(9);
  });

  it('revives a soft-deleted day rather than colliding with the hidden row', async () => {
    const db = makeDb();
    await service.ingestPunches(DEVICE, [punch('1001', '2026-07-14T09:00:00.000Z')], 0, db);
    expect(db.attendance.upsert.mock.calls[0]![0].update.deletedAt).toBeNull();
  });
});

describe('IclockService — command queue', () => {
  it('marks polled commands SENT so they are handed out once', async () => {
    const db = makeDb();
    db.deviceCommand.findMany = mock(async () => [{ id: 'c1', cmdId: 7, command: 'DATA UPDATE USERINFO' }]);

    const cmds = await service.takePendingCommands('dev-1', db);

    expect(cmds).toHaveLength(1);
    expect(db.deviceCommand.updateMany.mock.calls[0]![0].data).toMatchObject({ status: 'SENT' });
  });

  it('records a successful ACK', async () => {
    const db = makeDb();
    db.deviceCommand.findFirst = mock(async () => ({ id: 'c1' }));

    await service.acknowledgeCommand('dev-1', 7, 0, db);

    expect(db.deviceCommand.update.mock.calls[0]![0].data).toMatchObject({ status: 'ACKED', returnCode: 0 });
  });

  it('marks a non-zero return code as FAILED', async () => {
    const db = makeDb();
    db.deviceCommand.findFirst = mock(async () => ({ id: 'c1' }));

    await service.acknowledgeCommand('dev-1', 7, -1, db);

    expect(db.deviceCommand.update.mock.calls[0]![0].data).toMatchObject({ status: 'FAILED' });
  });
});
