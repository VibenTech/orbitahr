import type { Request, Response } from 'express';
import type { PrismaClient } from '@prisma/tenant-client';
import { storageService, type FileCategory } from '../services/storageService';

const VALID_CATEGORIES: FileCategory[] = ['avatars', 'documents', 'payslips', 'resumes'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME: Record<FileCategory, string[]> = {
  avatars:   ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  documents: ['application/pdf', 'application/msword',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              'image/jpeg', 'image/png', 'image/webp'],
  payslips:  ['application/pdf'],
  resumes:   ['application/pdf', 'application/msword',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
};

function getDb(req: Request): PrismaClient {
  return req.db as PrismaClient;
}

export class UploadController {
  // POST /api/uploads
  async upload(req: Request, res: Response): Promise<void> {
    try {
      type MulterFile = { fieldname: string; originalname: string; encoding: string; mimetype: string; size: number; buffer: Buffer };
      const file = (req as any).file as MulterFile | undefined;
      if (!file) {
        res.status(400).json({ success: false, message: 'No file provided' });
        return;
      }

      if (file.size > MAX_FILE_SIZE) {
        res.status(400).json({ success: false, message: 'File exceeds 10 MB limit' });
        return;
      }

      const category = (req.body.category as FileCategory) ?? 'documents';
      if (!VALID_CATEGORIES.includes(category)) {
        res.status(400).json({ success: false, message: `Invalid category. Must be one of: ${VALID_CATEGORIES.join(', ')}` });
        return;
      }

      const allowed = ALLOWED_MIME[category];
      if (!allowed.includes(file.mimetype)) {
        res.status(400).json({ success: false, message: `File type "${file.mimetype}" is not allowed for category "${category}". Allowed: ${allowed.join(', ')}` });
        return;
      }

      const tenantSlug = req.tenant?.slug ?? 'default';
      const { objectKey, url } = await storageService.upload(
        tenantSlug, category, file.originalname, file.mimetype, file.buffer,
      );

      // Auto-update related model if entityId + entityType provided
      const { entityType, entityId } = req.body;
      if (entityType && entityId) {
        const db = getDb(req);
        await this.linkToEntity(db, entityType, entityId, category, url);
      }

      res.status(201).json({ success: true, message: 'File uploaded successfully', data: { url, objectKey, category } });
    } catch (error) {
      res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Upload failed' });
    }
  }

  // GET /api/uploads/tenants/:slug/:category/:filename — auth-gated file proxy
  async serveFile(req: Request, res: Response): Promise<void> {
    try {
      const { slug, category, filename } = req.params;
      const objectKey = `tenants/${slug}/${category}/${filename}`;
      const stream = await storageService.getObject(objectKey);
      stream.pipe(res);
    } catch (error) {
      res.status(404).json({ success: false, message: 'File not found' });
    }
  }

  // GET /api/uploads/presign?key=...
  async presign(req: Request, res: Response): Promise<void> {
    try {
      const key = req.query.key as string;
      if (!key) { res.status(400).json({ success: false, message: 'key query param required' }); return; }
      const url = await storageService.getPresignedUrl(key);
      res.json({ success: true, data: { url } });
    } catch (error) {
      res.status(500).json({ success: false, message: error instanceof Error ? error.message : 'Failed to generate URL' });
    }
  }

  private async linkToEntity(db: PrismaClient, entityType: string, entityId: string, category: FileCategory, url: string): Promise<void> {
    const db_ = db as any;
    if (entityType === 'user' && category === 'avatars') {
      await db_.user.update({ where: { id: entityId }, data: { avatarUrl: url } });
    } else if (entityType === 'payroll' && category === 'payslips') {
      await db_.payroll.update({ where: { id: entityId }, data: { payslipUrl: url } });
    } else if (entityType === 'application' && category === 'resumes') {
      await db_.jobApplication.update({ where: { id: entityId }, data: { resumeUrl: url } });
    }
  }
}

export const uploadController = new UploadController();
