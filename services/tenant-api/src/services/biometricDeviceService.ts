import { isIP } from 'node:net';
import type { Prisma, PrismaClient, PunchMethod, DeviceStatus } from '@prisma/tenant-client';
import bcrypt from 'bcryptjs';

/* ────────────────────────────────────────────────────────────────────
   Biometric device service — enterprise (workspace-scoped) schema.

   Device-management CRUD. The ZKTeco/iClock ADMS protocol layer lives in
   iclockService.ts + iclockController.ts (mounted at
   /api/biometric/iclock) — devices authenticate there with SN + CommKey
   rather than a user JWT. Raw punches land in PunchEvent, which
   /api/biometric/logs already reads.

   The CommKey set here is what the device must present to authenticate. It
   is stored as a bcrypt hash and never returned to the client.
──────────────────────────────────────────────────────────────────── */

const DEVICE_INCLUDE = {
  office: { select: { id: true, name: true } },
} satisfies Prisma.BiometricDeviceInclude;

type DeviceWithRelations = Prisma.BiometricDeviceGetPayload<{ include: typeof DEVICE_INCLUDE }>;

export interface BiometricDeviceRow {
  id: string;
  name: string;
  serialNumber: string;
  model: string | null;
  type: PunchMethod;
  status: DeviceStatus;
  ipAddress: string | null;
  officeId: string | null;
  officeName: string | null;
  lastSyncAt: string | null;
  lastSeen: string | null;
  isActive: boolean;
  /** Whether a CommKey is configured. The key itself is never returned. */
  hasCommKey: boolean;
  enrolledCount: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

function toRow(d: DeviceWithRelations): BiometricDeviceRow {
  return {
    id: d.id,
    name: d.name,
    serialNumber: d.serialNumber,
    model: d.model,
    type: d.type,
    status: d.status,
    ipAddress: d.ipAddress,
    officeId: d.officeId,
    officeName: d.office?.name ?? null,
    lastSyncAt: d.lastSyncAt?.toISOString() ?? null,
    lastSeen: d.lastSeen?.toISOString() ?? null,
    isActive: d.isActive,
    // Never expose commKeyHash — only whether one is set.
    hasCommKey: !!d.commKeyHash,
    enrolledCount: d.enrolledCount,
    createdAt: d.createdAt.toISOString(),
    updatedAt: d.updatedAt.toISOString(),
    deletedAt: d.deletedAt?.toISOString() ?? null,
  };
}

const TYPE_VALUES: PunchMethod[] = ['FINGERPRINT', 'FACE', 'RFID', 'PIN', 'OTHER'];
const STATUS_VALUES: DeviceStatus[] = ['ONLINE', 'OFFLINE', 'MAINTENANCE'];

function normalizeType(input: unknown): PunchMethod {
  if (typeof input !== 'string') return 'OTHER';
  const upper = input.trim().toUpperCase();
  return (TYPE_VALUES as string[]).includes(upper) ? (upper as PunchMethod) : 'OTHER';
}

function normalizeStatus(input: unknown): DeviceStatus | undefined {
  if (typeof input !== 'string') return undefined;
  const upper = input.trim().toUpperCase();
  return (STATUS_VALUES as string[]).includes(upper) ? (upper as DeviceStatus) : undefined;
}

export interface CreateDeviceInput {
  name: string;
  serialNumber: string;
  model?: string;
  type?: string;
  status?: string;
  ipAddress?: string;
  officeId?: string;
  /** ADMS communication key the device must present. Stored hashed. */
  commKey?: string;
  isActive?: boolean;
}

/** Hash a CommKey for storage, or clear it when the admin blanks the field. */
async function resolveCommKeyHash(commKey: unknown): Promise<string | null | undefined> {
  if (commKey === undefined) return undefined; // not being changed
  if (commKey === null || String(commKey).trim() === '') return null; // cleared
  return bcrypt.hash(String(commKey).trim(), 12);
}

export interface SyncLogRow {
  id: string;
  deviceId: string | null;
  deviceName: string;
  employeeId: string | null;
  employeeName: string;
  punchType: string;
  punchMethod: string | null;
  punchState: string;
  punchTime: string;
  source: string;
}

function ipAddressOf(value: unknown): string | null {
  const ip = String(value ?? '').trim();
  if (!ip) return null;
  if (!isIP(ip)) throw new Error('Enter a valid IP address, like 192.168.1.40');
  return ip;
}

export class BiometricDeviceService {
  async list(workspaceId: string, db: PrismaClient): Promise<BiometricDeviceRow[]> {
    const rows = await db.biometricDevice.findMany({
      where: { workspaceId, deletedAt: null },
      include: DEVICE_INCLUDE,
      orderBy: { name: 'asc' },
    });
    return rows.map(toRow);
  }

  async getById(id: string, workspaceId: string, db: PrismaClient): Promise<BiometricDeviceRow | null> {
    const d = await db.biometricDevice.findFirst({ where: { id, workspaceId, deletedAt: null }, include: DEVICE_INCLUDE });
    return d ? toRow(d) : null;
  }

  async create(input: CreateDeviceInput, workspaceId: string, db: PrismaClient): Promise<BiometricDeviceRow> {
    if (!input.name?.trim()) throw new Error('Device name is required');
    if (!input.serialNumber?.trim()) throw new Error('Serial number is required');

    const serialNumber = input.serialNumber.trim();
    const duplicate = await db.biometricDevice.findFirst({
      where: { workspaceId, serialNumber, deletedAt: null },
      select: { id: true },
    });
    if (duplicate) throw new Error('A device with this serial number already exists');

    let officeId: string | null = null;
    if (input.officeId) {
      const office = await db.office.findFirst({ where: { id: input.officeId, workspaceId, deletedAt: null }, select: { id: true } });
      officeId = office?.id ?? null;
    }
    const device = await db.biometricDevice.create({
      data: {
        workspaceId,
        name: input.name.trim(),
        serialNumber,
        model: input.model,
        type: normalizeType(input.type),
        ipAddress: ipAddressOf(input.ipAddress),
        officeId,
        status: normalizeStatus(input.status) ?? 'OFFLINE',
        commKeyHash: (await resolveCommKeyHash(input.commKey)) ?? null,
        isActive: input.isActive ?? true,
      },
      include: DEVICE_INCLUDE,
    });
    return toRow(device);
  }

  async update(id: string, patch: Record<string, unknown>, workspaceId: string, db: PrismaClient): Promise<BiometricDeviceRow> {
    const existing = await db.biometricDevice.findFirst({ where: { id, workspaceId }, select: { id: true } });
    if (!existing) throw new Error('Device not found');

    if ('serialNumber' in patch && !String(patch.serialNumber ?? '').trim()) {
      throw new Error('Serial number is required');
    }

    const data: Prisma.BiometricDeviceUpdateInput = {};
    if (typeof patch.name === 'string' && patch.name.trim()) data.name = patch.name.trim();
    if (typeof patch.serialNumber === 'string' && patch.serialNumber.trim()) {
      const serialNumber = patch.serialNumber.trim();
      const duplicate = await db.biometricDevice.findFirst({
        where: { workspaceId, serialNumber, deletedAt: null, id: { not: id } },
        select: { id: true },
      });
      if (duplicate) throw new Error('A device with this serial number already exists');
      data.serialNumber = serialNumber;
    }
    if (patch.model !== undefined) data.model = patch.model as string | null;
    if (patch.type !== undefined) data.type = normalizeType(patch.type);
    if (patch.ipAddress !== undefined) data.ipAddress = ipAddressOf(patch.ipAddress);
    if (typeof patch.isActive === 'boolean') data.isActive = patch.isActive;
    if ('commKey' in patch) {
      const hash = await resolveCommKeyHash(patch.commKey);
      if (hash !== undefined) data.commKeyHash = hash;
    }
    if (patch.status !== undefined) {
      const status = normalizeStatus(patch.status);
      if (!status) throw new Error('Invalid device status');
      data.status = status;
    }
    if (patch.officeId !== undefined) {
      if (patch.officeId) {
        const office = await db.office.findFirst({ where: { id: patch.officeId as string, workspaceId, deletedAt: null }, select: { id: true } });
        data.office = office ? { connect: { id: office.id } } : { disconnect: true };
      } else {
        data.office = { disconnect: true };
      }
    }
    if ('deletedAt' in patch && patch.deletedAt === null) data.deletedAt = null;
    if ('archivedAt' in patch && typeof patch.archivedAt === 'string') data.deletedAt = new Date();

    const device = await db.biometricDevice.update({ where: { id }, data, include: DEVICE_INCLUDE });
    return toRow(device);
  }

  async softDelete(id: string, workspaceId: string, db: PrismaClient): Promise<void> {
    const existing = await db.biometricDevice.findFirst({ where: { id, workspaceId, deletedAt: null }, select: { id: true } });
    if (!existing) throw new Error('Device not found');
    await db.biometricDevice.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async bulkAction(ids: string[], action: 'delete' | 'archive' | 'restore', workspaceId: string, db: PrismaClient): Promise<number> {
    if (action === 'restore') {
      const res = await db.biometricDevice.updateMany({ where: { id: { in: ids }, workspaceId }, data: { deletedAt: null } });
      return res.count;
    }
    const res = await db.biometricDevice.updateMany({ where: { id: { in: ids }, workspaceId, deletedAt: null }, data: { deletedAt: new Date() } });
    return res.count;
  }

  /** Recent punch events — the closest real analog to a "device sync log". */
  async recentSyncLogs(workspaceId: string, limit: number, db: PrismaClient): Promise<SyncLogRow[]> {
    const rows = await db.punchEvent.findMany({
      where: { workspaceId, source: 'BIOMETRIC' },
      include: {
        device: { select: { id: true, name: true } },
        employee: { select: { id: true, firstName: true, lastName: true } },
      },
      orderBy: { punchTime: 'desc' },
      take: limit,
    });
    return rows.map((r) => ({
      id: r.id,
      deviceId: r.deviceId,
      deviceName: r.device?.name ?? 'Unknown device',
      employeeId: r.employeeId,
      employeeName: r.employee ? `${r.employee.firstName} ${r.employee.lastName}`.trim() : 'Unmatched',
      punchType: r.punchType,
      punchMethod: r.punchMethod,
      punchState: r.punchState,
      punchTime: r.punchTime.toISOString(),
      source: r.source,
    }));
  }
}

export const biometricDeviceService = new BiometricDeviceService();
