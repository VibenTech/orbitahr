import type { PrismaClient, DeviceCommand, CommandStatus, Prisma } from '@prisma/tenant-client';

export type CommandType =
  | 'CMD_RESTART'
  | 'CMD_SYNCTIME'
  | 'CMD_CLEAR_ATTLOG'
  | 'CMD_CLEAR_OPERLOG'
  | 'DATA QUERY ATTLOG'
  | 'DATA QUERY USERINFO'
  | 'DATA UPDATE USERINFO'
  | 'DATA DELETE USERINFO';

export interface EnqueueCommandInput {
  deviceId: string;
  command: CommandType;
  params?: Record<string, unknown>;
}

export class DeviceCommandService {

  async enqueueCommand(input: EnqueueCommandInput, db: PrismaClient): Promise<DeviceCommand> {
    return db.deviceCommand.create({
      data: {
        deviceId: input.deviceId,
        command: input.command,
        params: (input.params ?? undefined) as Prisma.InputJsonValue | undefined,
        status: 'PENDING',
      },
    });
  }

  /**
   * Returns the oldest PENDING command for a device and marks it SENT.
   * Called by GET /iclock/getrequest.
   */
  async nextPendingCommand(deviceId: string, db: PrismaClient): Promise<DeviceCommand | null> {
    const cmd = await db.deviceCommand.findFirst({
      where: { deviceId, status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
    });

    if (!cmd) return null;

    return db.deviceCommand.update({
      where: { id: cmd.id },
      data: { status: 'SENT', sentAt: new Date() },
    });
  }

  /**
   * Acknowledge a command after the device confirms execution.
   * Called by POST /iclock/devicecmd.
   */
  async acknowledgeCommand(
    cmdId: string,
    result: string,
    db: PrismaClient,
  ): Promise<DeviceCommand | null> {
    const cmd = await db.deviceCommand.findUnique({ where: { id: cmdId } });
    if (!cmd) return null;

    return db.deviceCommand.update({
      where: { id: cmdId },
      data: {
        status: 'ACKNOWLEDGED',
        ackAt: new Date(),
        result,
      },
    });
  }

  async failCommand(cmdId: string, db: PrismaClient): Promise<void> {
    await db.deviceCommand.update({
      where: { id: cmdId },
      data: {
        status: 'FAILED',
        retries: { increment: 1 },
      },
    });
  }

  /**
   * Acknowledge the most recent SENT command of a given type.
   * Used for DATA QUERY commands where the device pushes data to /cdata
   * instead of sending an explicit ACK to /devicecmd.
   */
  async acknowledgeDataQueryCommand(
    deviceId: string,
    command: string,
    db: PrismaClient,
    result = 'Data received from device',
  ): Promise<void> {
    const cmd = await db.deviceCommand.findFirst({
      where: { deviceId, command, status: 'SENT' },
      orderBy: { sentAt: 'desc' },
    });
    if (!cmd) return;
    await db.deviceCommand.update({
      where: { id: cmd.id },
      data: { status: 'ACKNOWLEDGED', ackAt: new Date(), result },
    });
  }

  async acknowledgeMostRecentSent(deviceId: string, success: boolean, db: PrismaClient): Promise<void> {
    const cmd = await db.deviceCommand.findFirst({
      where: { deviceId, status: 'SENT' },
      orderBy: { sentAt: 'desc' },
    });
    if (!cmd) return;
    await db.deviceCommand.update({
      where: { id: cmd.id },
      data: success
        ? { status: 'ACKNOWLEDGED', ackAt: new Date(), result: 'OK' }
        : { status: 'FAILED', retries: { increment: 1 } },
    });
  }

  /** Mark SENT commands older than `maxAgeMs` as FAILED (device ignored them). */
  async expireStuckCommands(deviceId: string, db: PrismaClient, maxAgeMs = 5 * 60 * 1000): Promise<number> {
    const cutoff = new Date(Date.now() - maxAgeMs);
    const result = await db.deviceCommand.updateMany({
      where: { deviceId, status: 'SENT', sentAt: { lt: cutoff } },
      data: { status: 'FAILED', result: 'Device did not respond within timeout' },
    });
    return result.count;
  }

  async listCommands(
    deviceId: string,
    status: CommandStatus | undefined,
    page: number,
    limit: number,
    db: PrismaClient,
  ) {
    const where = { deviceId, ...(status && { status }) };
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      db.deviceCommand.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      db.deviceCommand.count({ where }),
    ]);
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Format command as iClock protocol response line. */
  formatCommandResponse(cmd: DeviceCommand): string {
    const params = cmd.params as Record<string, unknown> | null;

    switch (cmd.command) {
      case 'CMD_RESTART':
        return `C:${cmd.id}:REBOOT`;

      case 'CMD_SYNCTIME': {
        const now = new Date();
        const ts = formatIClockDateTime(now);
        return `C:${cmd.id}:DATE TIME ${ts}`;
      }

      case 'CMD_CLEAR_ATTLOG':
        return `C:${cmd.id}:DATA CLEAR ATTLOG`;

      case 'CMD_CLEAR_OPERLOG':
        return `C:${cmd.id}:DATA CLEAR OPERLOG`;

      case 'DATA QUERY ATTLOG': {
        const start = params?.['startTime'] as string | undefined;
        const end = params?.['endTime'] as string | undefined;
        // Always include a date range so the device re-sends records.
        // Default: last 30 days → today. Without StartTime the device may skip
        // already-pushed records in realtime mode and return nothing.
        const defaultStart = formatIClockDateTime(new Date(Date.now() - 30 * 24 * 3600_000));
        const defaultEnd = formatIClockDateTime(new Date());
        return `C:${cmd.id}:DATA QUERY ATTLOG StartTime=${start ?? defaultStart}\tEndTime=${end ?? defaultEnd}`;
      }

      case 'DATA QUERY USERINFO':
        return `C:${cmd.id}:DATA QUERY USERINFO`;


      case 'DATA UPDATE USERINFO': {
        const pin = params?.['pin'] as string | undefined;
        const name = params?.['name'] as string | undefined;
        const privilege = params?.['privilege'] as number | undefined ?? 0;
        if (pin && name) {
          return `C:${cmd.id}:DATA UPDATE USERINFO PIN=${pin}\tName=${name}\tPrivilege=${privilege}\tPassword=\tCard=`;
        }
        return `C:${cmd.id}:DATA UPDATE USERINFO`;
      }

      case 'DATA DELETE USERINFO': {
        const pin = params?.['pin'] as string | undefined;
        if (pin) {
          return `C:${cmd.id}:DATA DELETE USERINFO PIN=${pin}`;
        }
        return `C:${cmd.id}:DATA DELETE USERINFO`;
      }

      default:
        return `C:${cmd.id}:${cmd.command}`;
    }
  }
}

function formatIClockDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
