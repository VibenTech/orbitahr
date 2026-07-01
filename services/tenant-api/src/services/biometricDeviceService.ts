import type { PrismaClient, BiometricDevice, DeviceStatus } from '@prisma/tenant-client';
import bcrypt from 'bcryptjs';

export interface RegisterDeviceInput {
  name: string;
  serialNumber: string;
  model?: string;
  location?: string;
  commKey?: string;
  timezone?: number;
}

export interface UpdateDeviceInput {
  name?: string;
  location?: string;
  model?: string;
  commKey?: string;
  timezone?: number;
  isActive?: boolean;
}

export class BiometricDeviceService {

  async listDevices(db: PrismaClient): Promise<BiometricDevice[]> {
    return db.biometricDevice.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  async getDevice(id: string, db: PrismaClient): Promise<BiometricDevice | null> {
    return db.biometricDevice.findUnique({ where: { id } });
  }

  async getDeviceBySerial(serialNumber: string, db: PrismaClient): Promise<BiometricDevice | null> {
    return db.biometricDevice.findUnique({ where: { serialNumber } });
  }

  async registerDevice(input: RegisterDeviceInput, db: PrismaClient): Promise<BiometricDevice> {
    const existing = await db.biometricDevice.findUnique({
      where: { serialNumber: input.serialNumber },
    });
    if (existing) {
      throw new Error(`Device with serial number ${input.serialNumber} is already registered`);
    }

    const commKeyHash = input.commKey ? await bcrypt.hash(input.commKey, 10) : null;

    return db.biometricDevice.create({
      data: {
        name: input.name,
        serialNumber: input.serialNumber,
        model: input.model ?? 'ZKTeco SenseFace 2A',
        location: input.location ?? null,
        commKeyHash: commKeyHash ?? '',
        timezone: input.timezone ?? 8,
        status: 'OFFLINE',
      },
    });
  }

  async updateDevice(id: string, input: UpdateDeviceInput, db: PrismaClient): Promise<BiometricDevice> {
    const device = await db.biometricDevice.findUnique({ where: { id } });
    if (!device) throw new Error('Device not found');

    const data: Partial<BiometricDevice> & { commKeyHash?: string } = {
      ...(input.name !== undefined && { name: input.name }),
      ...(input.location !== undefined && { location: input.location }),
      ...(input.model !== undefined && { model: input.model }),
      ...(input.timezone !== undefined && { timezone: input.timezone }),
      ...(input.isActive !== undefined && { isActive: input.isActive }),
    };

    if (input.commKey) {
      data.commKeyHash = await bcrypt.hash(input.commKey, 10);
    }

    return db.biometricDevice.update({ where: { id }, data });
  }

  async deleteDevice(id: string, db: PrismaClient): Promise<void> {
    const device = await db.biometricDevice.findUnique({ where: { id } });
    if (!device) throw new Error('Device not found');
    await db.biometricDevice.delete({ where: { id } });
  }

  /** Called by the heartbeat handler — marks device ONLINE and refreshes lastSeen/IP. */
  async heartbeat(
    id: string,
    ipAddress: string,
    db: PrismaClient,
    extra?: { firmware?: string; pushVersion?: string },
  ): Promise<void> {
    await db.biometricDevice.update({
      where: { id },
      data: {
        lastSeen: new Date(),
        ipAddress,
        status: 'ONLINE',
        ...(extra?.firmware && { firmware: extra.firmware }),
        ...(extra?.pushVersion && { pushVersion: extra.pushVersion }),
      },
    });
  }

  /**
   * Mark devices as OFFLINE if they haven't sent a heartbeat in the given
   * threshold (default 5 minutes). Called by a background cron job.
   */
  async markStaleDevicesOffline(thresholdMs: number = 5 * 60 * 1000, db: PrismaClient): Promise<void> {
    const cutoff = new Date(Date.now() - thresholdMs);
    await db.biometricDevice.updateMany({
      where: {
        status: 'ONLINE',
        lastSeen: { lt: cutoff },
      },
      data: { status: 'OFFLINE' },
    });
  }

  /** Paginated device request logs. */
  async getDeviceLogs(
    deviceId: string,
    page: number,
    limit: number,
    db: PrismaClient,
  ) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      db.biometricDeviceLog.findMany({
        where: { deviceId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      db.biometricDeviceLog.count({ where: { deviceId } }),
    ]);
    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /** Recent logs across all devices (for live console feed). */
  async getRecentLogs(
    limit: number,
    db: PrismaClient,
    deviceId?: string,
  ) {
    return db.biometricDeviceLog.findMany({
      where: deviceId ? { deviceId } : {},
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { device: { select: { name: true, serialNumber: true } } },
    });
  }

  /** Online devices list — lastSeen within 5 min. */
  async getOnlineDevices(db: PrismaClient): Promise<BiometricDevice[]> {
    return db.biometricDevice.findMany({
      where: { status: 'ONLINE', isActive: true },
      orderBy: { lastSeen: 'desc' },
    });
  }
}
