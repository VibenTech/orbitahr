import type { PrismaClient, BiometricDevice, PunchType, PunchMethod } from '@prisma/tenant-client';
import { recomputeMetrics } from './attendanceService';

/* ────────────────────────────────────────────────────────────────────
   iClock / ZKTeco ADMS ("Push SDK") protocol service.

   The device is an unattended HTTP client on the customer's LAN. It:
     1. GET  /cdata?SN=..&options=all   — asks for its configuration
     2. POST /cdata?SN=..&table=ATTLOG  — pushes punch records as TSV
     3. GET  /getrequest?SN=..          — polls for commands to run
     4. POST /devicecmd?SN=..           — ACKs a command it has run

   Punches land in PunchEvent (the existing raw log — it already carries
   deviceId + rawLogId with a @@unique dedupe key) and are then folded into the
   derived daily Attendance summary, so a biometric punch produces exactly the
   same downstream data as a web punch.

   Everything here is plain text: ZKTeco firmware ignores JSON and will retry
   forever if it doesn't see the ACK it expects.
──────────────────────────────────────────────────────────────────── */

/** ATTLOG status column → punch type. ZKTeco's "verify state" codes. */
const STATUS_TO_PUNCH_TYPE: Record<string, PunchType> = {
  '0': 'CHECK_IN',
  '1': 'CHECK_OUT',
  '2': 'BREAK_START',
  '3': 'BREAK_END',
  '4': 'CHECK_IN',  // overtime in — still a work-start punch
  '5': 'CHECK_OUT', // overtime out
};

/** ATTLOG verify column → how the employee identified themselves. */
const VERIFY_TO_METHOD: Record<string, PunchMethod> = {
  '0': 'PIN',
  '1': 'FINGERPRINT',
  '2': 'PIN',
  '3': 'RFID',
  '4': 'RFID',
  '15': 'FACE',
};

export interface ParsedPunch {
  /** The device-side user id (ZKTeco calls it PIN). Maps to Employee.biometricId. */
  pin: string;
  punchTime: Date;
  punchType: PunchType;
  punchMethod: PunchMethod;
  /** Stable per-device dedupe key — ATTLOG carries no log id of its own. */
  rawLogId: string;
}

export interface IngestReport {
  received: number;
  created: number;
  duplicates: number;
  unmatched: number;
  invalid: number;
}

/**
 * Parse an ATTLOG payload.
 *
 * Each line is tab-separated: PIN, datetime, status, verify, workcode, …
 * Malformed lines are skipped rather than failing the batch — a device that
 * gets a non-2xx will resend the entire buffer forever, so one bad row must
 * never block the good ones behind it.
 */
export function parseAttlog(body: string): { punches: ParsedPunch[]; invalid: number } {
  const punches: ParsedPunch[] = [];
  let invalid = 0;

  for (const line of body.split(/\r?\n/)) {
    const raw = line.trim();
    if (!raw) continue;

    const cols = raw.split('\t').map((c) => c.trim());
    const [pin, timeStr, status, verify] = cols;

    if (!pin || !timeStr) {
      invalid += 1;
      continue;
    }

    // Device sends "YYYY-MM-DD HH:mm:ss" in its configured timezone. We store
    // UTC and set the device TimeZone=0 in the config handshake, so treat the
    // wall-clock it reports as UTC.
    const punchTime = new Date(`${timeStr.replace(' ', 'T')}Z`);
    if (Number.isNaN(punchTime.getTime())) {
      invalid += 1;
      continue;
    }

    punches.push({
      pin,
      punchTime,
      punchType: STATUS_TO_PUNCH_TYPE[status ?? '0'] ?? 'CHECK_IN',
      punchMethod: VERIFY_TO_METHOD[verify ?? '1'] ?? 'OTHER',
      rawLogId: `${pin}:${punchTime.toISOString()}:${status ?? '0'}`,
    });
  }

  return { punches, invalid };
}

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export class IclockService {
  /**
   * Ingest a batch of parsed punches from one device.
   *
   * Each punch is independent: a duplicate (already-seen rawLogId) or an
   * unmatched PIN is counted and skipped, never thrown — the device would just
   * resend the whole buffer.
   */
  async ingestPunches(
    device: BiometricDevice,
    punches: ParsedPunch[],
    invalid: number,
    db: PrismaClient,
  ): Promise<IngestReport> {
    const report: IngestReport = {
      received: punches.length,
      created: 0,
      duplicates: 0,
      unmatched: 0,
      invalid,
    };

    // Batch the two per-punch lookups the loop used to do (dedup + PIN→employee)
    // into one query each. A device resends its whole buffer every heartbeat, so
    // this is the hot path — the old loop issued ~2 queries per punch (1000+ for
    // a 500-row buffer). The device's resend behaviour is also why dedup matters.
    const rawLogIds = punches.map((p) => p.rawLogId).filter(Boolean);
    const seenRows = rawLogIds.length
      ? await db.punchEvent.findMany({
          where: { deviceId: device.id, rawLogId: { in: rawLogIds } },
          select: { rawLogId: true },
        })
      : [];
    // Tracks both already-persisted rawLogIds AND ones seen earlier in THIS
    // buffer, so an in-batch duplicate is caught too.
    const processedRawIds = new Set(seenRows.map((r) => r.rawLogId));

    const pins = [...new Set(punches.map((p) => p.pin).filter(Boolean))];
    const employeeRows = pins.length
      ? await db.employee.findMany({
          where: { workspaceId: device.workspaceId, biometricId: { in: pins }, deletedAt: null },
          select: { id: true, biometricId: true },
        })
      : [];
    const employeeByPin = new Map(employeeRows.map((e) => [e.biometricId, e.id]));

    // The attendance policy is the same for every punch in this workspace batch —
    // resolve it once instead of per matched punch.
    const policy =
      (await db.attendancePolicy.findFirst({ where: { workspaceId: device.workspaceId, isActive: true, deletedAt: null } })) ??
      (await db.attendancePolicy.findFirst({ where: { workspaceId: null, isActive: true, deletedAt: null } }));

    for (const punch of punches) {
      try {
        // Already ingested (persisted or earlier in this buffer)? Duplicates are
        // the normal case, not an error.
        if (processedRawIds.has(punch.rawLogId)) {
          report.duplicates += 1;
          continue;
        }
        processedRawIds.add(punch.rawLogId);

        // The device knows a PIN, not an employee. Employee.biometricId is the
        // enrollment id captured in the Add Employee wizard.
        const employeeId = employeeByPin.get(punch.pin);

        if (!employeeId) {
          // Keep the punch. An unmatched record is a real event that HR needs to
          // see and reconcile (usually a missing biometricId on the employee) —
          // dropping it would lose someone's working day.
          await db.punchEvent.create({
            data: {
              workspaceId: device.workspaceId,
              deviceId: device.id,
              employeeId: null,
              punchType: punch.punchType,
              punchTime: punch.punchTime,
              punchMethod: punch.punchMethod,
              source: 'BIOMETRIC',
              punchState: 'UNMATCHED',
              rawLogId: punch.rawLogId,
            },
          });
          report.unmatched += 1;
          continue;
        }

        await this.applyPunch(device, employeeId, punch, policy, db);
        report.created += 1;
      } catch {
        // A single bad row must not abort the batch, or the device retries the
        // whole buffer forever and no punch ever lands.
        report.invalid += 1;
      }
    }

    await db.biometricDevice.update({
      where: { id: device.id },
      data: { lastSyncAt: new Date() },
    });

    return report;
  }

  /**
   * Write one matched punch and fold it into that employee's daily Attendance
   * summary, so a biometric punch produces the same derived data (hours,
   * overtime, half-day) as a web punch.
   */
  private async applyPunch(
    device: BiometricDevice,
    employeeId: string,
    punch: ParsedPunch,
    policy: Awaited<ReturnType<PrismaClient['attendancePolicy']['findFirst']>>,
    db: PrismaClient,
  ): Promise<void> {
    const workspaceId = device.workspaceId;
    const date = startOfUtcDay(punch.punchTime);

    await db.$transaction(async (tx) => {
      // Soft-deleted rows still occupy the [employeeId, date] slot, so revive
      // rather than colliding — same contract as the self-service path.
      const existing = await tx.attendance.findFirst({ where: { employeeId, date, deletedAt: null } });

      const checkIn =
        punch.punchType === 'CHECK_IN'
          ? // Earliest check-in of the day wins: an employee badging in twice
            // shouldn't push their start time later.
            existing?.checkIn && existing.checkIn <= punch.punchTime
            ? existing.checkIn
            : punch.punchTime
          : existing?.checkIn ?? null;

      const checkOut =
        punch.punchType === 'CHECK_OUT'
          ? // Latest check-out wins, for the mirror-image reason.
            existing?.checkOut && existing.checkOut >= punch.punchTime
            ? existing.checkOut
            : punch.punchTime
          : existing?.checkOut ?? null;

      const breakMinutes = existing?.breakMinutes ?? 0;
      const metrics = recomputeMetrics(checkIn, checkOut, breakMinutes, policy);

      const attendance = await tx.attendance.upsert({
        where: { employeeId_date: { employeeId, date } },
        update: {
          checkIn,
          checkOut,
          ...metrics,
          source: 'BIOMETRIC',
          deletedAt: null,
        },
        create: {
          workspaceId,
          employeeId,
          date,
          checkIn,
          checkOut,
          ...metrics,
          status: 'PRESENT',
          source: 'BIOMETRIC',
          breakMinutes: 0,
        },
      });

      await tx.punchEvent.create({
        data: {
          workspaceId,
          deviceId: device.id,
          employeeId,
          punchType: punch.punchType,
          punchTime: punch.punchTime,
          punchMethod: punch.punchMethod,
          source: 'BIOMETRIC',
          punchState: 'MATCHED',
          rawLogId: punch.rawLogId,
          attendanceId: attendance.id,
        },
      });
    });
  }

  /** Commands waiting to go down to this device, marked SENT as they're handed over. */
  async takePendingCommands(deviceId: string, db: PrismaClient, limit = 10) {
    const pending = await db.deviceCommand.findMany({
      where: { deviceId, status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    if (pending.length > 0) {
      await db.deviceCommand.updateMany({
        where: { id: { in: pending.map((c) => c.id) } },
        data: { status: 'SENT', sentAt: new Date() },
      });
    }
    return pending;
  }

  /** Record a device's ACK for a command it executed. Return=0 means success. */
  async acknowledgeCommand(
    deviceId: string,
    cmdId: number,
    returnCode: number,
    db: PrismaClient,
  ): Promise<void> {
    const command = await db.deviceCommand.findFirst({ where: { cmdId, deviceId }, select: { id: true } });
    if (!command) return;
    await db.deviceCommand.update({
      where: { id: command.id },
      data: {
        status: returnCode === 0 ? 'ACKED' : 'FAILED',
        returnCode,
        ackedAt: new Date(),
      },
    });
  }
}

export const iclockService = new IclockService();
