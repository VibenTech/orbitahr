import { Client as MinioClient } from 'minio';
import type { Readable } from 'node:stream';
import { config } from '../config/server';
import crypto from 'crypto';
import path from 'path';
import { masterPrisma } from '../lib/masterPrisma';

/** MinIO client typings omit statObject in some releases; runtime supports it. */
type MinioObjectStat = {
  size: number;
  metaData?: Record<string, string>;
};

type MinioClientWithStat = MinioClient & {
  statObject(bucketName: string, objectName: string): Promise<MinioObjectStat>;
  listObjectsV2(bucketName: string, prefix?: string, recursive?: boolean): NodeJS.ReadableStream;
};

export class StorageQuotaError extends Error {
  readonly code = 'STORAGE_QUOTA_EXCEEDED';
  constructor() { super('This workspace has reached its storage limit. Remove existing files or contact your platform administrator.'); }
}

export function canReserveStorageBytes(usedBytes: bigint, reservedBytes: bigint, requestedBytes: bigint, limitBytes: bigint | null): boolean {
  if (usedBytes < 0n || reservedBytes < 0n || requestedBytes < 0n) return false;
  return limitBytes === null || usedBytes + reservedBytes + requestedBytes <= limitBytes;
}

type FileCategory = 'avatars' | 'documents' | 'payslips' | 'resumes' | 'logos';

const ALLOWED_MIME_TYPES: Record<FileCategory, string[]> = {
  avatars: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  documents: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  payslips: ['application/pdf'],
  resumes: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  logos: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
};

class StorageService {
  private client: MinioClient | null = null;
  private initialised = false;

  private getClient(): MinioClient {
    if (!this.client) {
      this.client = new MinioClient({
        endPoint: config.minioEndpoint,
        port: config.minioPort,
        useSSL: config.minioUseSsl,
        accessKey: config.minioAccessKey,
        secretKey: config.minioSecretKey,
      });
    }
    return this.client;
  }

  async ensureBucket(): Promise<void> {
    if (this.initialised) return;
    const client = this.getClient();
    const bucket = config.minioBucket;
    const exists = await client.bucketExists(bucket);
    if (!exists) {
      await client.makeBucket(bucket, 'us-east-1');
    }
    
    // Public read policy for avatars and logos; other categories are private
    const policy = JSON.stringify({
      Version: '2012-10-17',
      Statement: [{
        Effect: 'Allow',
        Principal: { AWS: ['*'] },
        Action: ['s3:GetObject'],
        Resource: [
          `arn:aws:s3:::${bucket}/tenants/*/avatars/*`,
          `arn:aws:s3:::${bucket}/tenants/*/logos/*`
        ],
      }],
    });
    await client.setBucketPolicy(bucket, policy);
    this.initialised = true;
  }

  async upload(
    tenantSlug: string,
    category: FileCategory,
    originalName: string,
    mimeType: string,
    buffer: Buffer,
  ): Promise<{ objectKey: string; url: string }> {
    this.validateMimeType(category, mimeType);
    await this.ensureBucket();

    const tenant = await masterPrisma.tenant.findUnique({ where: { slug: tenantSlug }, select: { id: true, plan: true } });
    if (!tenant) throw new Error('Workspace storage configuration was not found');
    await masterPrisma.tenantStorageUsage.upsert({ where: { tenantId: tenant.id }, create: { tenantId: tenant.id }, update: {} });
    let usage = await masterPrisma.tenantStorageUsage.findUnique({ where: { tenantId: tenant.id }, select: { overrideLimitBytes: true, reconciledAt: true, usedBytes: true, reservedBytes: true } });
    await this.reconcileTenant(tenant.id, tenantSlug, usage?.reconciledAt ?? null);
    usage = await masterPrisma.tenantStorageUsage.findUnique({ where: { tenantId: tenant.id }, select: { overrideLimitBytes: true, reconciledAt: true, usedBytes: true, reservedBytes: true } });
    const policy = await masterPrisma.tenantStoragePolicy.findUnique({ where: { plan: tenant.plan }, select: { limitBytes: true } });
    const limit = usage?.overrideLimitBytes ?? policy?.limitBytes ?? null;
    if (!canReserveStorageBytes(usage?.usedBytes ?? 0n, usage?.reservedBytes ?? 0n, BigInt(buffer.length), limit)) throw new StorageQuotaError();
    const reserved = limit === null
      ? await masterPrisma.$executeRaw`UPDATE "TenantStorageUsage" SET "reservedBytes" = "reservedBytes" + ${BigInt(buffer.length)}, "updatedAt" = CURRENT_TIMESTAMP WHERE "tenantId" = ${tenant.id}`
      : await masterPrisma.$executeRaw`UPDATE "TenantStorageUsage" SET "reservedBytes" = "reservedBytes" + ${BigInt(buffer.length)}, "updatedAt" = CURRENT_TIMESTAMP WHERE "tenantId" = ${tenant.id} AND "usedBytes" + "reservedBytes" + ${BigInt(buffer.length)} <= ${limit}`;
    if (reserved !== 1) throw new StorageQuotaError();

    const ext = path.extname(originalName) || '';
    const objectKey = `tenants/${tenantSlug}/${category}/${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;

    try {
      await this.getClient().putObject(config.minioBucket, objectKey, buffer, buffer.length, { 'Content-Type': mimeType });
      await masterPrisma.$transaction([
        masterPrisma.tenantStorageObject.create({ data: { objectKey, tenantId: tenant.id, category, originalName: path.basename(originalName).slice(0, 255), mimeType, sizeBytes: BigInt(buffer.length) } }),
        masterPrisma.tenantStorageUsage.update({ where: { tenantId: tenant.id }, data: { usedBytes: { increment: BigInt(buffer.length) }, reservedBytes: { decrement: BigInt(buffer.length) }, objectCount: { increment: 1 } } }),
      ]);
    } catch (error) {
      await this.getClient().removeObject(config.minioBucket, objectKey).catch(() => undefined);
      await masterPrisma.tenantStorageUsage.update({ where: { tenantId: tenant.id }, data: { reservedBytes: { decrement: BigInt(buffer.length) } } }).catch(() => undefined);
      throw error;
    }

    const url = `/api/uploads/${objectKey}`;
    return { objectKey, url };
  }

  async getPresignedUrl(objectKey: string, expirySeconds = 3600): Promise<string> {
    await this.ensureBucket();
    return this.getClient().presignedGetObject(config.minioBucket, objectKey, expirySeconds);
  }

  async getObject(objectKey: string): Promise<Readable> {
    const stream = await this.getClient().getObject(config.minioBucket, objectKey);
    return stream as Readable;
  }

  /** Object metadata + size (for setting Content-Type when proxying downloads). */
  async statObject(objectKey: string): Promise<{ size: number; metaData: Record<string, string> }> {
    await this.ensureBucket();
    const client = this.getClient() as MinioClientWithStat;
    const stat = await client.statObject(config.minioBucket, objectKey);
    return {
      size: stat.size,
      metaData: (stat.metaData ?? {}) as Record<string, string>,
    };
  }

  async deleteObject(objectKey: string): Promise<void> {
    const record = await masterPrisma.tenantStorageObject.findUnique({ where: { objectKey }, select: { tenantId: true, sizeBytes: true } });
    await this.getClient().removeObject(config.minioBucket, objectKey);
    if (record) await masterPrisma.$transaction([
      masterPrisma.tenantStorageObject.delete({ where: { objectKey } }),
      masterPrisma.tenantStorageUsage.update({ where: { tenantId: record.tenantId }, data: { usedBytes: { decrement: record.sizeBytes }, objectCount: { decrement: 1 } } }),
    ]);
  }

  private async reconcileTenant(tenantId: string, tenantSlug: string, reconciledAt: Date | null): Promise<void> {
    if (reconciledAt) return;
    const prefix = `tenants/${tenantSlug}/`;
    const stream = (this.getClient() as MinioClientWithStat).listObjectsV2(config.minioBucket, prefix, true);
    const objects: Array<{ name: string; size: number; lastModified?: Date }> = [];
    for await (const object of stream as AsyncIterable<{ name?: string; size?: number; lastModified?: Date }>) {
      if (object.name && typeof object.size === 'number') objects.push({ name: object.name, size: object.size, ...(object.lastModified ? { lastModified: object.lastModified } : {}) });
    }
    const totalBytes = objects.reduce((total, object) => total + BigInt(object.size), 0n);
    const now = new Date();
    await masterPrisma.$transaction(async (tx) => {
      const claim = await tx.tenantStorageUsage.updateMany({ where: { tenantId, reconciledAt: null }, data: { usedBytes: totalBytes, objectCount: objects.length, reconciledAt: now } });
      if (claim.count === 0) return;
      if (objects.length) await tx.tenantStorageObject.createMany({ data: objects.map((object) => ({
        objectKey: object.name, tenantId, category: object.name.split('/')[2] ?? 'other',
        originalName: object.name.split('/').at(-1) ?? object.name, mimeType: 'application/octet-stream', sizeBytes: BigInt(object.size),
        ...(object.lastModified ? { createdAt: object.lastModified } : {}),
      })), skipDuplicates: true });
    });
  }

  private validateMimeType(category: FileCategory, mimeType: string): void {
    const allowed = ALLOWED_MIME_TYPES[category];
    if (!allowed.includes(mimeType)) {
      throw new Error(`File type ${mimeType} is not allowed for ${category}. Allowed: ${allowed.join(', ')}`);
    }
  }
}

export const storageService = new StorageService();
export type { FileCategory };
