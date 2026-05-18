import type { PrismaClient } from '@prisma/tenant-client';
import { config } from '../config/server';
import { NotificationService } from './notificationService';

const notificationService = new NotificationService();

function assetsPortalUrl(): string | undefined {
  const raw = config.frontendUrl.split(',')[0]?.trim();
  if (!raw) return undefined;
  return `${raw.replace(/\/$/, '')}/assets`;
}

export interface CreateAssetData {
  name: string;
  category: string;
  description?: string;
  serialNumber?: string;
  purchaseDate?: string;
  purchasePrice?: number;
  currentValue?: number;
  condition?: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'DAMAGED';
  location?: string;
  notes?: string;
}

export interface UpdateAssetData {
  name?: string;
  category?: string;
  description?: string;
  serialNumber?: string;
  purchaseDate?: string;
  purchasePrice?: number;
  currentValue?: number;
  condition?: 'EXCELLENT' | 'GOOD' | 'FAIR' | 'POOR' | 'DAMAGED';
  status?: 'AVAILABLE' | 'ASSIGNED' | 'MAINTENANCE' | 'RETIRED' | 'LOST';
  location?: string;
  notes?: string;
}

export interface AssignAssetData {
  assignedToId: string;
  notes?: string;
}

export interface AssetFilters {
  search?: string;
  status?: string;
  category?: string;
  assignedToId?: string;
  page?: number;
  limit?: number;
}

const ASSET_INCLUDE = {
  assignedTo: {
    select: { id: true, firstName: true, lastName: true, email: true, avatar: true, department: { select: { name: true } } },
  },
  assignedBy: {
    select: { id: true, firstName: true, lastName: true },
  },
} as const;

async function generateAssetTag(db: PrismaClient): Promise<string> {
  const db_ = db as any;
  const last = await db_.asset.findFirst({
    orderBy: { createdAt: 'desc' },
    select: { assetTag: true },
  });
  let next = 1;
  if (last?.assetTag) {
    const match = last.assetTag.match(/^AST-(\d+)$/);
    if (match) next = parseInt(match[1], 10) + 1;
  }
  return `AST-${String(next).padStart(5, '0')}`;
}

export async function listAssets(filters: AssetFilters, db: PrismaClient) {
  const db_ = db as any;
  const { search, status, category, assignedToId, page = 1, limit = 20 } = filters;

  const where: any = {};
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { assetTag: { contains: search, mode: 'insensitive' } },
      { serialNumber: { contains: search, mode: 'insensitive' } },
      { category: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (status) where.status = status;
  if (category) where.category = { equals: category, mode: 'insensitive' };
  if (assignedToId) where.assignedToId = assignedToId;

  const [total, assets] = await Promise.all([
    db_.asset.count({ where }),
    db_.asset.findMany({
      where,
      include: ASSET_INCLUDE,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    data: assets,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getAssetByTag(assetTag: string, db: PrismaClient) {
  const db_ = db as any;
  const asset = await db_.asset.findFirst({
    where: { assetTag },
    select: {
      assetTag: true,
      name: true,
      category: true,
      description: true,
      condition: true,
      status: true,
      location: true,
      serialNumber: true,
      assignedAt: true,
      assignedTo: {
        select: {
          firstName: true,
          lastName: true,
          department: { select: { name: true } },
        },
      },
    },
  });
  if (!asset) throw new Error('Asset not found');
  return asset;
}

export async function getAsset(id: string, db: PrismaClient) {
  const db_ = db as any;
  const asset = await db_.asset.findUnique({
    where: { id },
    include: {
      ...ASSET_INCLUDE,
      history: {
        include: {
          assignedTo: { select: { id: true, firstName: true, lastName: true } },
          assignedBy: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      },
    },
  });
  if (!asset) throw new Error('Asset not found');
  return asset;
}

export async function createAsset(data: CreateAssetData, createdById: string, db: PrismaClient) {
  const db_ = db as any;
  const assetTag = await generateAssetTag(db);

  const asset = await db_.asset.create({
    data: {
      assetTag,
      name: data.name,
      category: data.category,
      description: data.description,
      serialNumber: data.serialNumber,
      purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : undefined,
      purchasePrice: data.purchasePrice,
      currentValue: data.currentValue,
      condition: data.condition ?? 'GOOD',
      status: 'AVAILABLE',
      location: data.location,
      notes: data.notes,
    },
    include: ASSET_INCLUDE,
  });

  await db_.assetHistory.create({
    data: {
      assetId: asset.id,
      action: 'CREATED',
      assignedById: createdById,
      newStatus: 'AVAILABLE',
      notes: 'Asset created',
    },
  });

  return asset;
}

export async function updateAsset(id: string, data: UpdateAssetData, updatedById: string, db: PrismaClient) {
  const db_ = db as any;
  const existing = await db_.asset.findUnique({ where: { id } });
  if (!existing) throw new Error('Asset not found');

  const updated = await db_.asset.update({
    where: { id },
    data: {
      name: data.name,
      category: data.category,
      description: data.description,
      serialNumber: data.serialNumber,
      purchaseDate: data.purchaseDate ? new Date(data.purchaseDate) : undefined,
      purchasePrice: data.purchasePrice,
      currentValue: data.currentValue,
      condition: data.condition,
      status: data.status,
      location: data.location,
      notes: data.notes,
      updatedAt: new Date(),
    },
    include: ASSET_INCLUDE,
  });

  if (data.status && data.status !== existing.status) {
    await db_.assetHistory.create({
      data: {
        assetId: id,
        action: 'STATUS_CHANGED',
        assignedById: updatedById,
        previousStatus: existing.status,
        newStatus: data.status,
        notes: `Status changed from ${existing.status} to ${data.status}`,
      },
    });
  }

  return updated;
}

export async function assignAsset(id: string, data: AssignAssetData, assignedById: string, db: PrismaClient) {
  const db_ = db as any;
  const existing = await db_.asset.findUnique({ where: { id } });
  if (!existing) throw new Error('Asset not found');
  if (existing.status === 'RETIRED') throw new Error('Cannot assign a retired asset');
  if (existing.status === 'LOST') throw new Error('Cannot assign a lost asset');

  const updated = await db_.asset.update({
    where: { id },
    data: {
      assignedToId: data.assignedToId,
      assignedById,
      assignedAt: new Date(),
      status: 'ASSIGNED',
      updatedAt: new Date(),
    },
    include: ASSET_INCLUDE,
  });

  await db_.assetHistory.create({
    data: {
      assetId: id,
      action: 'ASSIGNED',
      assignedToId: data.assignedToId,
      assignedById,
      previousStatus: existing.status,
      newStatus: 'ASSIGNED',
      notes: data.notes,
    },
  });

  // Fire-and-forget email to assignee
  import('../services/emailService').then(({ emailService }) => {
    const assignee = (updated as any).assignedTo;
    if (assignee?.email) {
      emailService
        .sendAssetAssigned(assignee.email, assignee.firstName, updated.name, updated.assetTag, assetsPortalUrl())
        .catch((err) => console.error('[assetService] assignment notify email failed:', err));
    } else {
      console.warn('[assetService] assignment notify skipped — assignee has no email', assignee?.id ?? '(unknown)');
    }
  }).catch((err) =>
    console.error('[assetService] assignment notify setup failed:', err),
  );

  // In-app notification to the assignee
  notificationService.assetAssigned(data.assignedToId, updated.name, id, db);

  return updated;
}

export async function unassignAsset(id: string, unassignedById: string, notes: string | undefined, db: PrismaClient) {
  const db_ = db as any;
  const existing = await db_.asset.findUnique({ where: { id } });
  if (!existing) throw new Error('Asset not found');
  if (!existing.assignedToId) throw new Error('Asset is not currently assigned');

  const updated = await db_.asset.update({
    where: { id },
    data: {
      assignedToId: null,
      assignedById: null,
      assignedAt: null,
      status: 'AVAILABLE',
      updatedAt: new Date(),
    },
    include: ASSET_INCLUDE,
  });

  await db_.assetHistory.create({
    data: {
      assetId: id,
      action: 'RETURNED',
      assignedToId: existing.assignedToId,
      assignedById: unassignedById,
      previousStatus: 'ASSIGNED',
      newStatus: 'AVAILABLE',
      notes: notes ?? 'Asset returned',
    },
  });

  // In-app notification to the previous assignee
  if (existing.assignedToId) {
    notificationService.assetUnassigned(existing.assignedToId, existing.name, db);
  }

  return updated;
}

export async function deleteAsset(id: string, db: PrismaClient) {
  const db_ = db as any;
  const existing = await db_.asset.findUnique({ where: { id } });
  if (!existing) throw new Error('Asset not found');
  if (existing.assignedToId) throw new Error('Cannot delete an assigned asset. Unassign it first.');
  await db_.asset.delete({ where: { id } });
}

export async function getAssetCategories(db: PrismaClient): Promise<string[]> {
  const db_ = db as any;
  const results = await db_.asset.findMany({
    select: { category: true },
    distinct: ['category'],
    orderBy: { category: 'asc' },
  });
  return results.map((r: any) => r.category);
}

export async function getAssetHistory(id: string, page: number, limit: number, db: PrismaClient) {
  const db_ = db as any;
  const skip = (page - 1) * limit;
  const where = { assetId: id };

  const [data, total] = await Promise.all([
    db_.assetHistory.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true } },
        assignedBy: { select: { id: true, firstName: true, lastName: true } },
      },
    }),
    db_.assetHistory.count({ where }),
  ]);

  return { data, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

export async function getAssetStats(db: PrismaClient, departmentId?: string) {
  const db_ = db as any;
  const where = departmentId
    ? { assignedTo: { departmentId } }
    : {};
  const [total, byStatus] = await Promise.all([
    db_.asset.count({ where }),
    db_.asset.groupBy({ by: ['status'], _count: { id: true }, where }),
  ]);
  const statusMap: Record<string, number> = {};
  for (const row of byStatus) statusMap[row.status] = row._count.id;
  return {
    total,
    available: statusMap['AVAILABLE'] ?? 0,
    assigned: statusMap['ASSIGNED'] ?? 0,
    maintenance: statusMap['MAINTENANCE'] ?? 0,
    retired: statusMap['RETIRED'] ?? 0,
    lost: statusMap['LOST'] ?? 0,
  };
}
