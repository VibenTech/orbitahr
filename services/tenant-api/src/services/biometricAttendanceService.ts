import type {
  PrismaClient,
  BiometricPunchState,
  BiometricVerifyMode,
  AttendanceSource,
} from '@prisma/tenant-client';

export interface RawAttendanceRecord {
  employeeCode: string;
  timestamp: Date;
  punchState: BiometricPunchState;
  verifyMode: BiometricVerifyMode;
  workCode?: string;
  rawPayload: string;
}

export interface ProcessedAttendanceResult {
  stored: number;        // raw records saved
  duplicates: number;   // skipped duplicates
  linked: number;       // matched to an HRMS user
  unlinked: string[];   // employee codes with no user match
}

/**
 * Parse the ZKTeco ATTLOG text body into structured records.
 *
 * Body format (tab-delimited, one record per line):
 *   <PIN>\t<YYYY-MM-DD HH:mm:ss>\t<punchState>\t<verifyMode>\t<workCode>\t<reserved1>\t<reserved2>
 *
 * punchState: 0=CHECK_IN 1=CHECK_OUT 2=BREAK_OUT 3=BREAK_IN 4=OVERTIME_IN 5=OVERTIME_OUT
 * verifyMode: 0=PIN 1=FINGERPRINT 2=PASSWORD 3=BADGE 10/11/15=FACE (15 on ZAM70 Ver3.x)
 */
export function parseAttLog(body: string, timezoneOffset: number = 5): RawAttendanceRecord[] {
  const records: RawAttendanceRecord[] = [];

  for (const line of body.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('ATTLOG') || trimmed.startsWith('table=')) continue;

    const parts = trimmed.split('\t');
    if (parts.length < 4) continue;

    const [pin, datetimeStr, stateRaw, verifyRaw, workCode] = parts;
    if (!pin || !datetimeStr || !stateRaw) continue;

    const timestamp = parseIClockDate(datetimeStr.trim(), timezoneOffset);
    if (!timestamp) continue;

    records.push({
      employeeCode: pin.trim(),
      timestamp,
      punchState: mapPunchState(stateRaw.trim()),
      verifyMode: mapVerifyMode(verifyRaw?.trim() ?? '0'),
      workCode: workCode?.trim() || undefined,
      rawPayload: trimmed,
    });
  }

  return records;
}

function parseIClockDate(s: string, timezoneOffset: number = 5): Date | null {
  // Expected: "YYYY-MM-DD HH:mm:ss"
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, sec] = m;

  // Construct a Date object as UTC representing the clock-face reading of the device
  const utcMs = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(sec));
  if (isNaN(utcMs)) return null;

  // Subtract the timezoneOffset hours to obtain the true UTC time
  const dt = new Date(utcMs - timezoneOffset * 60 * 60 * 1000);
  return dt;
}

function mapPunchState(raw: string): BiometricPunchState {
  switch (raw) {
    case '0': return 'CHECK_IN';
    case '1': return 'CHECK_OUT';
    case '2': return 'BREAK_OUT';
    case '3': return 'BREAK_IN';
    case '4': return 'OVERTIME_IN';
    case '5': return 'OVERTIME_OUT';
    default: return 'OTHER';
  }
}

function mapVerifyMode(raw: string): BiometricVerifyMode {
  switch (raw) {
    case '0': return 'PIN';
    case '1': return 'FINGERPRINT';
    case '2': return 'PASSWORD';
    case '3': return 'BADGE';
    // Face recognition — ZAM70/SenseFace firmware (Ver3.x) reports 15;
    // older iClock SDK used 10; 11 = Face+PIN
    case '10':
    case '11':
    case '15': return 'FACE';
    default: return 'OTHER';
  }
}

/**
 * Name-based fuzzy matching: normalizes first+last name and tries
 * an exact case-insensitive match, then a "starts-with" fallback.
 * Returns the best-matching user id or null.
 */
async function findUserByName(rawName: string, db: PrismaClient): Promise<string | null> {
  const normalised = rawName.trim().toLowerCase().replace(/\s+/g, ' ');
  const users = await db.user.findMany({
    where: { isActive: true },
    select: { id: true, firstName: true, lastName: true },
  });

  // Exact full-name match
  let match = users.find(u => {
    const full = `${u.firstName} ${u.lastName}`.toLowerCase();
    return full === normalised;
  });
  if (match) return match.id;

  // Last-name-first format: "Doe John"
  match = users.find(u => {
    const reversed = `${u.lastName} ${u.firstName}`.toLowerCase();
    return reversed === normalised;
  });
  if (match) return match.id;

  // Starts-with (device may truncate long names)
  match = users.find(u => {
    const full = `${u.firstName} ${u.lastName}`.toLowerCase();
    return full.startsWith(normalised) || normalised.startsWith(full);
  });
  if (match) return match.id;

  return null;
}

export class BiometricAttendanceService {

  /**
   * Persist raw attendance records from the device, link to HRMS users,
   * and upsert Attendance rows (check-in / check-out on same-day record).
   *
   * Returns a summary for the iClock OK response and SSE broadcasting.
   */
  async processRecords(
    deviceId: string,
    records: RawAttendanceRecord[],
    db: PrismaClient,
  ): Promise<ProcessedAttendanceResult & { events: ProcessedEvent[] }> {
    const device = await db.biometricDevice.findUnique({
      where: { id: deviceId },
      select: { timezone: true },
    });
    const tz = device?.timezone ?? 8;

    let stored = 0;
    let duplicates = 0;
    let linked = 0;
    const unlinkedCodes = new Set<string>();
    const events: ProcessedEvent[] = [];

    for (const rec of records) {
      // --- Resolve user by biometricId first, then try name ---
      let userId: string | null = null;

      const byBiometricId = await db.user.findFirst({
        where: { biometricId: rec.employeeCode, isActive: true },
        select: { id: true, firstName: true, lastName: true },
      });

      if (byBiometricId) {
        userId = byBiometricId.id;
      } else if (rec.employeeCode) {
        // Attempt name-based match when employee code looks like a name
        const nameMatch = /[a-zA-Z]/.test(rec.employeeCode)
          ? await findUserByName(rec.employeeCode, db)
          : null;
        if (nameMatch) userId = nameMatch;
      }

      // --- Deduplicate and store raw record ---
      try {
        const raw = await db.biometricRawAttendance.upsert({
          where: {
            deviceId_employeeCode_timestamp: {
              deviceId,
              employeeCode: rec.employeeCode,
              timestamp: rec.timestamp,
            },
          },
          create: {
            deviceId,
            employeeCode: rec.employeeCode,
            userId,
            timestamp: rec.timestamp,
            punchState: rec.punchState,
            verifyMode: rec.verifyMode,
            workCode: rec.workCode ?? null,
            rawPayload: rec.rawPayload,
            processed: false,
          },
          update: {}, // Skip if duplicate
        });

        // If the record already existed the upsert "creates" an empty update — detect via createdAt
        const isNew = Math.abs(raw.createdAt.getTime() - Date.now()) < 5000;
        if (!isNew) {
          duplicates++;
          continue;
        }
        stored++;
      } catch {
        duplicates++;
        continue;
      }

      if (!userId) {
        unlinkedCodes.add(rec.employeeCode);
        continue;
      }

      linked++;

      // --- Upsert Attendance row ---
      const attendanceDate = dayOnly(rec.timestamp, tz);
      const isIn = rec.punchState === 'CHECK_IN' || rec.punchState === 'OVERTIME_IN';
      const isOut = rec.punchState === 'CHECK_OUT' || rec.punchState === 'OVERTIME_OUT';

      try {
        let attendance = await db.attendance.findFirst({
          where: { userId, date: attendanceDate },
        });

        if (!attendance) {
          // 1st punch of the day
          let checkInVal: Date | null = null;
          let checkOutVal: Date | null = null;

          if (isIn) {
            checkInVal = rec.timestamp;
          } else if (isOut) {
            checkOutVal = rec.timestamp;
          } else {
            // Default fallback for OTHER: first punch of the day is check-in
            checkInVal = rec.timestamp;
          }

          attendance = await db.attendance.create({
            data: {
              userId,
              date: attendanceDate,
              checkIn: checkInVal,
              checkOut: checkOutVal,
              status: 'PRESENT',
              source: 'BIOMETRIC' as AttendanceSource,
            },
          });
        } else {
          // Subsequent punch of the day
          const updateData: Record<string, unknown> = {
            source: 'BIOMETRIC' as AttendanceSource,
          };

          if (isIn) {
            if (!attendance.checkIn) updateData['checkIn'] = rec.timestamp;
          } else if (isOut) {
            if (!attendance.checkOut || rec.timestamp > attendance.checkOut) {
              updateData['checkOut'] = rec.timestamp;
            }
          } else {
            // Default fallback for OTHER:
            if (!attendance.checkIn) {
              updateData['checkIn'] = rec.timestamp;
            } else if (!attendance.checkOut || rec.timestamp > attendance.checkOut) {
              updateData['checkOut'] = rec.timestamp;
            }
          }

          if (Object.keys(updateData).length > 1) {
            attendance = await db.attendance.update({
              where: { id: attendance.id },
              data: updateData,
            });
          }
        }

        // Link raw record → attendance
        await db.biometricRawAttendance.updateMany({
          where: {
            deviceId,
            employeeCode: rec.employeeCode,
            timestamp: rec.timestamp,
          },
          data: { processed: true, attendanceId: attendance.id },
        });

        const user = await db.user.findUnique({
          where: { id: userId },
          select: { firstName: true, lastName: true },
        });

        events.push({
          attendanceId: attendance.id,
          userId,
          userName: user ? `${user.firstName} ${user.lastName}` : rec.employeeCode,
          employeeCode: rec.employeeCode,
          punchState: rec.punchState,
          verifyMode: rec.verifyMode,
          timestamp: rec.timestamp,
          deviceId,
        });
      } catch (err) {
        console.error('[biometricAttendance] attendance upsert error:', err);
      }
    }

    return { stored, duplicates, linked, unlinked: Array.from(unlinkedCodes), events };
  }

  /** Paginated biometric attendance log for the admin panel. */
  async getAttendanceLogs(
    page: number,
    limit: number,
    db: PrismaClient,
    filters: { deviceId?: string; userId?: string; from?: Date; to?: Date } = {},
  ) {
    const skip = (page - 1) * limit;
    const where = {
      ...(filters.deviceId && { deviceId: filters.deviceId }),
      ...(filters.userId && { userId: filters.userId }),
      ...(filters.from || filters.to
        ? { timestamp: { gte: filters.from, lte: filters.to } }
        : {}),
    };

    const [rawData, total] = await Promise.all([
      db.biometricRawAttendance.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip,
        take: limit,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
          device: { select: { id: true, name: true, serialNumber: true, timezone: true } },
          attendance: { select: { id: true, checkIn: true, checkOut: true, status: true } },
        },
      }),
      db.biometricRawAttendance.count({ where }),
    ]);

    // Augment unlinked records with device-side enrolled user name (if downloaded via USERINFO)
    const unlinkedCodes = [...new Set(rawData.filter(r => !r.userId).map(r => r.employeeCode))];
    const enrolledMap = new Map<string, string>();
    if (unlinkedCodes.length > 0 && filters.deviceId) {
      const enrolled = await (db as any).biometricEnrolledUser.findMany({
        where: { deviceId: filters.deviceId, pin: { in: unlinkedCodes } },
        select: { pin: true, name: true },
      }) as Array<{ pin: string; name: string }>;
      for (const e of enrolled) enrolledMap.set(e.pin, e.name);
    }

    const data = rawData.map(r => ({
      ...r,
      enrolledUser: !r.userId && enrolledMap.has(r.employeeCode)
        ? { name: enrolledMap.get(r.employeeCode)! }
        : null,
    }));

    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** List users with no biometricId (unlinked). */
  async getUnlinkedUsers(db: PrismaClient) {
    return db.user.findMany({
      where: { isActive: true, biometricId: null },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        avatarUrl: true,
        department: { select: { id: true, name: true } },
      },
      orderBy: { firstName: 'asc' },
    });
  }

  /** Manually set the biometricId (device PIN) for a user. */
  async linkEmployee(userId: string, biometricId: string, db: PrismaClient) {
    return db.user.update({
      where: { id: userId },
      data: { biometricId },
      select: { id: true, firstName: true, lastName: true, biometricId: true },
    });
  }

  /**
   * After linking an employee to a biometric PIN, retroactively process all
   * historical raw attendance records for that PIN so they appear in the
   * Attendance module immediately (check-in / check-out / status).
   */
  async backfillAttendance(userId: string, biometricId: string, db: PrismaClient): Promise<number> {
    // Find all unprocessed raw records for this PIN
    const unprocessed = await db.biometricRawAttendance.findMany({
      where: { employeeCode: biometricId, processed: false },
      orderBy: { timestamp: 'asc' },
    });

    // Also update any records that were stored but userId was null
    await db.biometricRawAttendance.updateMany({
      where: { employeeCode: biometricId, userId: null },
      data: { userId },
    });

    const deviceIds = [...new Set(unprocessed.map(r => r.deviceId))];
    const devices = await db.biometricDevice.findMany({
      where: { id: { in: deviceIds } },
      select: { id: true, timezone: true },
    });
    const deviceTzMap = new Map(devices.map(d => [d.id, d.timezone]));

    let backfilled = 0;

    for (const rec of unprocessed) {
      try {
        const tz = deviceTzMap.get(rec.deviceId) ?? 8;
        const attendanceDate = dayOnly(rec.timestamp, tz);
        const isIn = rec.punchState === 'CHECK_IN' || rec.punchState === 'OVERTIME_IN';
        const isOut = rec.punchState === 'CHECK_OUT' || rec.punchState === 'OVERTIME_OUT';

        let attendance = await db.attendance.findFirst({ where: { userId, date: attendanceDate } });

        if (!attendance) {
          // 1st punch of the day
          let checkInVal: Date | null = null;
          let checkOutVal: Date | null = null;

          if (isIn) {
            checkInVal = rec.timestamp;
          } else if (isOut) {
            checkOutVal = rec.timestamp;
          } else {
            // Default fallback for OTHER: first punch of the day is check-in
            checkInVal = rec.timestamp;
          }

          attendance = await db.attendance.create({
            data: {
              userId,
              date: attendanceDate,
              checkIn: checkInVal,
              checkOut: checkOutVal,
              status: 'PRESENT',
              source: 'BIOMETRIC' as AttendanceSource,
            },
          });
        } else {
          // Subsequent punch of the day
          const updateData: Record<string, unknown> = { source: 'BIOMETRIC' as AttendanceSource };

          if (isIn) {
            if (!attendance.checkIn) updateData['checkIn'] = rec.timestamp;
          } else if (isOut) {
            if (!attendance.checkOut || rec.timestamp > attendance.checkOut) {
              updateData['checkOut'] = rec.timestamp;
            }
          } else {
            // Default fallback for OTHER:
            if (!attendance.checkIn) {
              updateData['checkIn'] = rec.timestamp;
            } else if (!attendance.checkOut || rec.timestamp > attendance.checkOut) {
              updateData['checkOut'] = rec.timestamp;
            }
          }

          if (Object.keys(updateData).length > 1) {
            attendance = await db.attendance.update({ where: { id: attendance.id }, data: updateData });
          }
        }

        await db.biometricRawAttendance.update({
          where: { id: rec.id },
          data: { processed: true, attendanceId: attendance.id, userId },
        });
        backfilled++;
      } catch (err) {
        console.error('[backfillAttendance] error:', err);
      }
    }

    return backfilled;
  }

  async unlinkEmployee(userId: string, db: PrismaClient) {
    return db.user.update({
      where: { id: userId },
      data: { biometricId: null },
      select: { id: true, firstName: true, lastName: true, biometricId: true },
    });
  }
}

export interface ProcessedEvent {
  attendanceId: string;
  userId: string;
  userName: string;
  employeeCode: string;
  punchState: BiometricPunchState;
  verifyMode: BiometricVerifyMode;
  timestamp: Date;
  deviceId: string;
}

function dayOnly(d: Date, timezoneOffset: number = 5): Date {
  // Adjust UTC date to device local time representation
  const local = new Date(d.getTime() + timezoneOffset * 60 * 60 * 1000);
  // Return a new Date representing the start of the day in that local time (at UTC 00:00)
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
}
