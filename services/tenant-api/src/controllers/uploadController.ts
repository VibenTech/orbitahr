import path from 'path';
import type { Request, Response } from 'express';
import type { Readable } from 'node:stream';
import { storageService, type FileCategory } from '../services/storageService';
import { publicServerErrorMessage } from '../utils/publicError';
import { sniffMime, isImageMime } from '../utils/fileSignature';
import { getDb } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { config } from '../config/server';
import { hasPermission } from '../utils/hasPermission';
import { resolveWidestScope } from '../utils/permissionScope';
import { documentViewer, visibleDocuments } from '../utils/documentAccess';
import type { PrismaClient } from '@prisma/tenant-client';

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

      // Magic-byte verification (H-7): the check above trusts the client's
      // Content-Type. Sniff the real bytes so a spoofed label can't smuggle
      // non-image content into a world-readable avatar/logo folder.
      const detected = sniffMime(file.buffer);
      const isImageCategory = allowed.every((m) => m.startsWith('image/'));
      let storedMime = file.mimetype;
      if (isImageCategory) {
        // avatars/logos: the stored bytes MUST be a real, allowed image, and we
        // persist the DETECTED type — never the client's claim.
        if (!isImageMime(detected) || !allowed.includes(detected as string)) {
          res.status(400).json({ success: false, message: 'File contents are not a valid image.' });
          return;
        }
        storedMime = detected as string;
      } else if (file.mimetype === 'application/pdf' && detected !== 'application/pdf') {
        // PDFs have a stable signature and are accepted for documents,
        // payslips and resumes. Do not let a client-selected MIME type store
        // arbitrary text or executable bytes as a PDF.
        res.status(400).json({ success: false, message: 'File contents do not match an allowed type.' });
        return;
      } else if (detected && !allowed.includes(detected)) {
        // Other categories: if the bytes ARE fingerprintable and contradict the
        // allowlist (e.g. an executable mislabeled as a PDF), reject.
        res.status(400).json({ success: false, message: 'File contents do not match an allowed type.' });
        return;
      }

      const tenantSlug = req.tenant?.slug;
      if (!tenantSlug) {
        res.status(400).json({ success: false, message: 'Workspace not found' });
        return;
      }
      const { objectKey, url } = await storageService.upload(
        tenantSlug, category, file.originalname, storedMime, file.buffer,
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
      if (error instanceof Error && 'code' in error && error.code === 'STORAGE_QUOTA_EXCEEDED') {
        res.status(413).json({ success: false, code: 'STORAGE_QUOTA_EXCEEDED', message: msg });
        return;
      }
      if (msg.startsWith('FORBIDDEN')) {
        res.status(403).json({ success: false, message: 'Access denied' });
        return;
      }
      res.status(500).json({ success: false, message: publicServerErrorMessage(error, 'Upload failed') });
    }
  }

  // GET /api/uploads/tenants/:slug/:category/:filename — auth-gated file proxy
  /**
   * Object-level authorization for the file proxy. Returns true if the caller
   * may read this object.
   *  - avatars / logos: public (the route bypasses auth for them).
   *  - documents: must own the Document/EmployeeDocument, or hold a
   *    document:view scope that covers its owner (private docs excepted).
   *  - payslips: payroll:view for the whole workspace (employees read their own via
   *    the separate generated-PDF route, which is row-scoped).
   *  - resumes: job:view (recruitment).
   */
  private async canServe(req: Request, category: FileCategory, objectKey: string): Promise<boolean> {
    if (category === 'avatars' || category === 'logos') return true;

    const user = req.user;
    if (!user) return false;
    if (user.isSuperAdmin) return true;

    const db = getDb(req);
    const workspaceId = user.workspaceId!;

    if (category === 'payslips') {
      // Everyone holds payroll:view for their own payslip; a stored file isn't tied to a person here.
      return (await resolveWidestScope(user.userId, workspaceId, 'payroll', 'view', db)) === 'all';
    }

    if (category === 'resumes') {
      return hasPermission(user, 'job:view');
    }

    if (category === 'documents') {
      // Company document (may have no owner) or an employee's legal document.
      const doc = await db.document.findFirst({
        where: { objectKey, workspaceId, deletedAt: null },
        select: { id: true },
      });
      if (doc) {
        if (!hasPermission(user, 'document:view')) return false;
        const readable = await db.document.findFirst({
          where: { objectKey, workspaceId, deletedAt: null, ...visibleDocuments(await documentViewer(req, 'view')) },
          select: { id: true },
        });
        return !!readable;
      }

      const empDoc = await db.employeeDocument.findFirst({
        where: { objectKey, workspaceId, deletedAt: null },
        select: { employeeId: true },
      });
      if (empDoc) {
        return this.scopeCoversOwner(user, workspaceId, empDoc.employeeId, db);
      }

      // An expense receipt: readable by whoever can see that claim (the
      // claimant, their approvers, finance).
      const claim = await db.expense.findFirst({
        where: { receiptUrl: objectKey, workspaceId, deletedAt: null },
        select: { employeeId: true },
      });
      if (claim) {
        return this.scopeCoversOwner(user, workspaceId, claim.employeeId, db, 'expense');
      }

      // No row references this key — it is orphaned/unknown; deny.
      return false;
    }

    return false;
  }

  /** Whether the caller's `<module>:view` scope covers a record owned by ownerEmployeeId. */
  private async scopeCoversOwner(
    user: NonNullable<Request['user']>,
    workspaceId: string,
    ownerEmployeeId: string | null | undefined,
    db: PrismaClient,
    module: 'document' | 'expense' = 'document',
  ): Promise<boolean> {
    const scope = await resolveWidestScope(user.userId, workspaceId, module, 'view', db);
    if (!scope) return false;
    if (scope === 'all') return true;
    if (ownerEmployeeId && ownerEmployeeId === user.employeeId) return true;
    if (ownerEmployeeId && (scope === 'team' || scope === 'department')) {
      const target = await db.employee.findFirst({
        where: { id: ownerEmployeeId, workspaceId },
        select: { managerId: true, departmentId: true },
      });
      if (scope === 'team' && target?.managerId === user.employeeId) return true;
      if (scope === 'department' && target?.departmentId && target.departmentId === user.departmentId) return true;
    }
    return false;
  }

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

      // Object-level authorization. Tenant-slug matching alone let any signed-in
      // user stream any document/payslip/résumé in their tenant given the key
      // (H-6). avatars/logos are intentionally public (the route skips auth for
      // them). Everything else is checked against the owning row's scope.
      const authorized = await this.canServe(req, category as FileCategory, objectKey);
      if (!authorized) {
        res.status(403).json({ success: false, message: 'Access denied' });
        return;
      }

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
      // Never let the browser MIME-sniff a served file into something executable
      // — matters most for the world-readable avatars/logos folders (H-7).
      res.setHeader('X-Content-Type-Options', 'nosniff');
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

      // Same check as the file proxy: a link is as good as the file.
      const category = key.split('/')[2] as FileCategory;
      if (!VALID_CATEGORIES.includes(category) || !(await this.canServe(req, category, key))) {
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
    if (!userId) {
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
      const row = await db.payrollItem.findFirst({
        where: { id: entityId },
        select: { employee: { select: { userId: true } } },
      });
      if (!row) {
        throw new Error('Payroll record not found');
      }
      if (row.employee.userId !== userId && !hasPermission(req.user!, 'payroll:edit')) {
        throw new Error('FORBIDDEN: You cannot attach a payslip to this payroll record');
      }
      return;
    }

    if (entityType === 'application' && category === 'resumes') {
      if (!hasPermission(req.user!, 'job:edit')) {
        throw new Error('FORBIDDEN: Only HR or Admin can attach a resume to an application');
      }
      await db_.jobApplication.update({ where: { id: entityId }, data: { resumeUrl: url } });
      return;
    }
  }
}

export const uploadController = new UploadController();
