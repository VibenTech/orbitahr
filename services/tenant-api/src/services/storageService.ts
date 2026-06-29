import { Client as MinioClient } from 'minio';
import type { Readable } from 'node:stream';
import { config } from '../config/server';
import crypto from 'crypto';
import path from 'path';

/** MinIO client typings omit statObject in some releases; runtime supports it. */
type MinioObjectStat = {
  size: number;
  metaData?: Record<string, string>;
};

type MinioClientWithStat = MinioClient & {
  statObject(bucketName: string, objectName: string): Promise<MinioObjectStat>;
};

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

    const ext = path.extname(originalName) || '';
    const objectKey = `tenants/${tenantSlug}/${category}/${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;

    await this.getClient().putObject(config.minioBucket, objectKey, buffer, buffer.length, { 'Content-Type': mimeType });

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
    await this.getClient().removeObject(config.minioBucket, objectKey);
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
