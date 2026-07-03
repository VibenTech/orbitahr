import path from 'path';
import type { Request, Response } from 'express';
import type { Readable } from 'node:stream';
import { storageService, type FileCategory } from '../services/storageService';
import { publicServerErrorMessage } from '../utils/publicError';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { config } from '../config/server';
import { hasPermission } from '../utils/hasPermission';

function paramString(v: string | string[] | undefined): string | undefined {
  if (v === undefined) return undefined;
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === 'string' ? s : undefined;
}

const VALID_CATEGORIES: FileCategory[] = ['avatars', 'documents', 'payslips', 'resumes', 'logos'];
const MAX_FILE_SIZE = config.maxUploadFileSizeBytes;

const ALLOWED_MIME: Record<FileCategory, string[]> = {
  avatars:   ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  documents: ['application/pdf', 'application/msword',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              'image/jpeg', 'image/jpg', 'image/png', 'image/webp'],
  payslips:  ['application/pdf'],
  resumes:   ['application/pdf', 'application/msword',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  logos:     ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
};

function mimeFromFilename(filename: string): string | undefined {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.pdf') return 'application/pdf';
  if (ext === '.doc') return 'application/msword';
  if (ext === '.docx') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  return undefined;
}

export class UploadController {
  constructor() {
    this.upload = this.upload.bind(this);
    this.serveFile = this.serveFile.bind(this);
    this.presign = this.presign.bind(this);
  }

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

      const tenantSlug = req.tenant?.slug;
      if (!tenantSlug) {
        res.status(400).json({ success: false, message: 'Workspace not found' });
        return;
      }
      const { objectKey, url } = await storageService.upload(
        tenantSlug, category, file.originalname, file.mimetype, file.buffer,
      );

      // Auto-update related model if entityId + entityType provided
      const { entityType, entityId } = req.body;
      if (entityType && entityId) {
        const db = getDb(req);
        await this.linkToEntity(db, entityType, entityId, category, url, req);
      }

      res.status(201).json({ success: true, message: 'File uploaded successfully', data: { url, objectKey, category } });
    } catch (error) {
      logApiError(req, 'upload_controller_error', error);
      const msg = error instanceof Error ? error.message : '';
      if (msg.startsWith('FORBIDDEN')) {
        res.status(403).json({ success: false, message: 'Access denied' });
        return;
      }
      res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Upload failed') });
    }
  }

  // GET /api/uploads/tenants/:slug/:category/:filename — auth-gated file proxy
  async serveFile(req: Request, res: Response): Promise<void> {
    try {
      const slug = paramString(req.params.slug);
      const category = paramString(req.params.category);
      const filenameRaw = paramString(req.params.filename);

      if (!slug || !category || !filenameRaw) {
        res.status(400).json({ success: false, message: 'Missing path parameters' });
        return;
      }

      if (!VALID_CATEGORIES.includes(category as FileCategory)) {
        res.status(400).json({ success: false, message: 'Invalid file category' });
        return;
      }

      if (!req.tenant || slug !== req.tenant.slug) {
        res.status(403).json({ success: false, message: 'File path does not match this workspace' });
        return;
      }

      let decoded: string;
      try {
        decoded = decodeURIComponent(filenameRaw);
      } catch {
        res.status(400).json({ success: false, message: 'Invalid filename' });
        return;
      }
      if (!decoded || decoded.includes('..') || decoded.includes('/') || decoded.includes('\\')) {
        res.status(400).json({ success: false, message: 'Invalid filename' });
        return;
      }

      const objectKey = `tenants/${slug}/${category}/${decoded}`;
      const stat = await storageService.statObject(objectKey);
      const md = stat.metaData;
      let contentType =
        md['content-type'] ??
        md['Content-Type'] ??
        mimeFromFilename(decoded);
      if (!contentType) contentType = 'application/octet-stream';

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Cache-Control', 'private, max-age=3600');
      if (
        contentType === 'application/pdf' ||
        contentType === 'application/msword' ||
        contentType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ) {
        res.setHeader('Content-Disposition', 'inline');
      }

      const stream: Readable = await storageService.getObject(objectKey);
      stream.on('error', () => {
        stream.destroy();
        if (!res.headersSent) {
          res.status(500).end();
        } else {
          res.destroy();
        }
      });
      stream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.status(404).json({ success: false, message: 'File not found' });
      }
    }
  }

  // GET /api/uploads/presign?key=...
  async presign(req: Request, res: Response): Promise<void> {
    try {
      const key = req.query.key as string;
      if (!key) { res.status(400).json({ success: false, message: 'key query param required' }); return; }

      const tenantSlug = req.tenant?.slug;
      if (!tenantSlug || !key.startsWith(`tenants/${tenantSlug}/`)) {
        res.status(403).json({ success: false, message: 'Access denied' });
        return;
      }

      const url = await storageService.getPresignedUrl(key);
      res.json({ success: true, data: { url } });
    } catch (error) {
      res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Failed to generate URL') });
    }
  }

  private async linkToEntity(
    db: ReturnType<typeof getDb>,
    entityType: string,
    entityId: string,
    category: FileCategory,
    url: string,
    req: Request,
  ): Promise<void> {
    const ALLOWED_ENTITY_TYPES = ['user', 'payroll', 'application'] as const;
    if (entityType && !ALLOWED_ENTITY_TYPES.includes(entityType as any)) {
      throw new Error(`Invalid entity type: ${entityType}`);
    }

    const userId = req.user?.userId;
    const role = req.user?.role;
    if (!userId || !role) {
      throw new Error('FORBIDDEN: Authentication required');
    }

    const db_ = db as any;

    if (entityType === 'user' && category === 'avatars') {
      if (entityId !== userId) {
        throw new Error('FORBIDDEN: You can only link an avatar to your own profile');
      }
      await db_.user.update({ where: { id: entityId }, data: { avatarUrl: url } });
      return;
    }

    if (entityType === 'payroll' && category === 'payslips') {
      const row = await db.payroll.findFirst({
        where: { id: entityId },
        select: { userId: true },
      });
      if (!row) {
        throw new Error('Payroll record not found');
      }
      if (row.userId !== userId && !hasPermission(req.user!, 'payroll:edit')) {
        throw new Error('FORBIDDEN: You cannot attach a payslip to this payroll record');
      }
      await db_.payroll.update({ where: { id: entityId }, data: { payslipUrl: url } });
      return;
    }

    if (entityType === 'application' && category === 'resumes') {
      if (!hasPermission(req.user!, 'jobs:edit')) {
        throw new Error('FORBIDDEN: Only HR or Admin can attach a resume to an application');
      }
      await db_.jobApplication.update({ where: { id: entityId }, data: { resumeUrl: url } });
      return;
    }
  }
}

export const uploadController = new UploadController();
