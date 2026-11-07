import { Client as MinioClient } from 'minio';
import type { Readable } from 'node:stream';

type StorageConfig = {
  endpoint: string;
  port: number;
  useSSL: boolean;
  accessKey: string;
  secretKey: string;
  bucket: string;
};
type MinioClientWithStat = MinioClient & { statObject(bucketName: string, objectName: string): Promise<{ size: number; metaData?: Record<string, string> }> };

function readConfig(): StorageConfig | null {
  const endpoint = process.env['MINIO_ENDPOINT']?.trim() ?? '';
  const accessKey = process.env['MINIO_ACCESS_KEY']?.trim() ?? '';
  const secretKey = process.env['MINIO_SECRET_KEY']?.trim() ?? '';
  if (!endpoint && !accessKey && !secretKey) return null;
  if (!endpoint || !accessKey || !secretKey) {
    throw new Error('CMS media MinIO requires MINIO_ENDPOINT, MINIO_ACCESS_KEY, and MINIO_SECRET_KEY');
  }
  const port = Number.parseInt(process.env['MINIO_PORT'] ?? '9000', 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('MINIO_PORT must be a valid TCP port');
  return {
    endpoint,
    port,
    useSSL: process.env['MINIO_USE_SSL'] === 'true',
    accessKey,
    secretKey,
    bucket: process.env['MINIO_BUCKET']?.trim() || 'orbitahr',
  };
}

/** CMS objects stay private in MinIO; public and preview access is authorized by the platform API. */
class CmsMediaStorage {
  private config: StorageConfig | null | undefined;
  private client: MinioClient | null = null;
  private bucketReady = false;

  isConfigured(): boolean {
    if (this.config === undefined) this.config = readConfig();
    return this.config !== null;
  }

  private getClient(): MinioClient | null {
    if (!this.isConfigured()) return null;
    if (!this.client) {
      const config = this.config!;
      this.client = new MinioClient({
        endPoint: config.endpoint,
        port: config.port,
        useSSL: config.useSSL,
        accessKey: config.accessKey,
        secretKey: config.secretKey,
      });
    }
    return this.client;
  }

  private async ensureBucket(client: MinioClient): Promise<void> {
    if (this.bucketReady) return;
    const bucket = this.config!.bucket;
    if (!(await client.bucketExists(bucket))) await client.makeBucket(bucket, 'us-east-1');
    this.bucketReady = true;
  }

  async put(key: string, filename: string, mimeType: string, bytes: Buffer): Promise<void> {
    const client = this.getClient();
    if (!client) throw new Error('CMS media MinIO is not configured');
    await this.ensureBucket(client);
    const safeFilename = filename.replace(/[\r\n"\\]/g, '_').slice(0, 180);
    await client.putObject(this.config!.bucket, key, bytes, bytes.length, {
      'Content-Type': mimeType,
      'Content-Disposition': `inline; filename="${safeFilename}"`,
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
  }

  async get(key: string): Promise<Readable> {
    const client = this.getClient();
    if (!client) throw new Error('CMS media MinIO is not configured');
    await this.ensureBucket(client);
    return (await client.getObject(this.config!.bucket, key)) as Readable;
  }

  async delete(key: string): Promise<void> {
    const client = this.getClient();
    if (!client) return;
    await client.removeObject(this.config!.bucket, key);
  }

  async listTenantObjects(prefix = 'tenants/'): Promise<Array<{ objectKey: string; sizeBytes: number; lastModified: Date | null }>> {
    const client = this.getClient();
    if (!client) throw new Error('CMS media MinIO is not configured');
    if (!prefix.startsWith('tenants/')) throw new Error('Only tenant object prefixes can be listed');
    await this.ensureBucket(client);
    const stream = client.listObjectsV2(this.config!.bucket, prefix, true);
    const objects: Array<{ objectKey: string; sizeBytes: number; lastModified: Date | null }> = [];
    for await (const item of stream as AsyncIterable<{ name?: string; size?: number; lastModified?: Date }>) {
      if (item.name && typeof item.size === 'number') objects.push({ objectKey: item.name, sizeBytes: item.size, lastModified: item.lastModified ?? null });
    }
    return objects;
  }

  async presignTenantObject(objectKey: string, expirySeconds = 300): Promise<string> {
    const client = this.getClient();
    if (!client) throw new Error('CMS media MinIO is not configured');
    if (!objectKey.startsWith('tenants/')) throw new Error('Only tenant objects can be signed here');
    await this.ensureBucket(client);
    return client.presignedGetObject(this.config!.bucket, objectKey, expirySeconds);
  }

  async getTenantObject(objectKey: string): Promise<{ stream: Readable; size: number; mimeType: string }> {
    const client = this.getClient();
    if (!client) throw new Error('CMS media MinIO is not configured');
    if (!objectKey.startsWith('tenants/')) throw new Error('Only tenant objects can be viewed here');
    await this.ensureBucket(client);
    const stat = await (client as MinioClientWithStat).statObject(this.config!.bucket, objectKey);
    return { stream: await this.get(objectKey), size: stat.size, mimeType: stat.metaData?.['content-type'] ?? 'application/octet-stream' };
  }
}

export const cmsMediaStorage = new CmsMediaStorage();
