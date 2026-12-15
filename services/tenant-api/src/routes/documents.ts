import { Router } from 'express';
import type { Request, Response } from 'express';
import { body, param, query } from 'express-validator';
import path from 'path';
import { authenticateToken, requirePermission } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { getDb, getTenantSlug } from '../utils/getDb';
import { logApiError } from '../lib/logger';
import { successResponse, errorResponse } from '../utils/response';
import { parseListPagination, listPaginationMeta, LIST_MAX_PAGE_SIZE } from '../utils/pagination';
import { storageService } from '../services/storageService';
import { NotificationService } from '../services/notificationService';
import { resolveWidestScope } from '../utils/permissionScope';
import { documentViewer, documentsInScope, signatureRequestsInScope, visibleDocuments, type DocumentViewer } from '../utils/documentAccess';
import { hasPermission } from '../utils/hasPermission';
import { expandFieldRule, filterFields, getFieldRule } from '../utils/fieldAccess';

const router = Router();
router.use(authenticateToken);

/* Field-level read policy for the document module — maps the Role Builder's
   catalog field ids (rbac.ts) to the wire keys transformDocument returns. The
   sensitive fields (content → file access, expiry_date, category, is_verified)
   are kept out of the always-keep list so a role can exclude them. */
const DOCUMENT_READ_MAP: Record<string, readonly string[]> = {
  name: ['name'],
  folder: ['folder'],
  owner: ['owner', 'ownerEmployeeId'],
  visibility: ['visibility'],
  tags: ['tags'],
  uploaded_date: ['uploadedDate'],
  content: ['fileUrl', 'objectKey', 'mimeType'],
  signature_status: ['signatureStatus'],
  category: ['category'],
  expiry_date: ['expiresAt'],
  is_verified: ['isVerified'],
};
// Structural keys the UI needs regardless of field restrictions.
const DOCUMENT_READ_ALWAYS_KEEP = [
  'id', 'ownerEmployeeId', 'uploadedByEmployeeId', 'uploadedBy', 'fileType',
  'fileSize', 'size', 'requireSignature', 'signerEmployeeId', 'signerName',
  'sentAt', 'signedAt', 'createdAt', 'updatedAt',
] as const;

const notificationService = new NotificationService();

const employeeSelect = { id: true, firstName: true, lastName: true, avatarUrl: true };

const docInclude = {
  owner: { select: employeeSelect },
  uploadedBy: { select: employeeSelect },
  signer: { select: employeeSelect },
};

const VISIBILITY_TO_DB: Record<string, string> = { private: 'PRIVATE', team: 'TEAM', company: 'WORKSPACE', organization: 'ORGANIZATION' };
const VISIBILITY_FROM_DB: Record<string, string> = { PRIVATE: 'private', TEAM: 'team', WORKSPACE: 'company', ORGANIZATION: 'organization' };
const SIG_FROM_DB: Record<string, string> = { NONE: 'none', AWAITING: 'awaiting', SIGNED: 'signed', DECLINED: 'declined', EXPIRED: 'expired' };

/**
 * Filing, sharing and asking for signatures is library work (`document:edit`).
 * Self-service `document:create` covers adding a private file of your own.
 */
function mayManageLibrary(req: Request): boolean {
  return !!req.user!.isSuperAdmin || hasPermission(req.user!, 'document:edit');
}
const LIBRARY_DENIED = 'Only HR can choose the folder, share a document or request a signature. Your upload is private to you and HR.';

/** File type from the display name, or from the stored file when the name has no extension ("My passport"). */
function fileTypeOf(name: unknown, objectKey: string): string {
  const ext = path.extname(String(name ?? '')) || path.extname(objectKey);
  return (ext.slice(1) || 'file').toLowerCase();
}

/** Where a signature notice takes the signer: the E-Signatures tab. */
function signLink(documentId: string): string {
  return `/documents?tab=esign&doc=${documentId}`;
}

/** Archived documents keep their record but leave every working list. */
const ARCHIVED_FOLDER = 'Archived';

/** Tells the signer a document is waiting for them, if they have a login. */
async function notifySigner(signerEmployeeId: string, doc: { id: string; name: string }, db: any): Promise<void> {
  const signer = await db.employee.findUnique({ where: { id: signerEmployeeId }, select: { userId: true } });
  if (!signer?.userId) return;
  await notificationService.create(signer.userId, 'Signature requested', `${doc.name} is awaiting your signature.`, db, {
    type: 'info', category: 'general', actionUrl: signLink(doc.id),
  });
}

/** Clears the pending notices of a signer who no longer has to answer. */
async function releaseSigner(signerEmployeeId: string | null, doc: { id: string; name: string }, db: any): Promise<void> {
  if (!signerEmployeeId) return;
  const signer = await db.employee.findUnique({ where: { id: signerEmployeeId }, select: { userId: true } });
  if (signer?.userId) await clearSignatureNotices(signer.userId, doc, db);
}

/**
 * Once the signer has answered, their "Signature requested" / "reminder"
 * notices for that document are done with. Older notices carry no link, so
 * they are matched on their text.
 */
async function clearSignatureNotices(userId: string, doc: { id: string; name: string }, db: any): Promise<void> {
  try {
    await db.notification.updateMany({
      where: {
        userId,
        isRead: false,
        OR: [
          { actionUrl: signLink(doc.id) },
          { title: 'Signature requested', message: `${doc.name} is awaiting your signature.` },
          { title: 'Signature reminder', message: `Reminder: ${doc.name} is still awaiting your signature.` },
        ],
      },
      data: { isRead: true },
    });
  } catch {
    // A notice that can't be cleared mustn't undo the signature.
  }
}

function employeeName(e: { firstName: string; lastName: string } | null | undefined): string | null {
  return e ? `${e.firstName} ${e.lastName}` : null;
}

function formatSize(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let val = bytes;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return `${val.toFixed(val >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

function toIso(d: any) {
  return d?.toISOString?.() ?? d ?? null;
}

function transformDocument(row: any) {
  return {
    id: row.id,
    name: row.name,
    folder: row.folder,
    ownerEmployeeId: row.ownerEmployeeId,
    owner: employeeName(row.owner) ?? 'Unassigned',
    uploadedByEmployeeId: row.uploadedByEmployeeId,
    uploadedBy: employeeName(row.uploadedBy),
    visibility: VISIBILITY_FROM_DB[row.visibility] ?? 'private',
    fileType: row.fileType,
    fileSize: row.fileSize,
    size: formatSize(row.fileSize),
    // Stored files are served through the authenticated proxy (same checks as the document).
    fileUrl: row.fileUrl ?? (row.objectKey ? `/api/uploads/${row.objectKey}` : null),
    objectKey: row.objectKey,
    mimeType: row.mimeType,
    tags: Array.isArray(row.tags) ? row.tags : [],
    requireSignature: row.requireSignature,
    signatureStatus: SIG_FROM_DB[row.signatureStatus] ?? 'none',
    signerEmployeeId: row.signerEmployeeId,
    signerName: row.signerName ?? employeeName(row.signer),
    sentAt: toIso(row.sentAt),
    expiresAt: toIso(row.expiresAt),
    signedAt: toIso(row.signedAt),
    uploadedDate: toIso(row.uploadedDate),
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

/** Rows for the response, without the signature details the viewer may not follow. */
async function transformForViewer(rows: any[], viewer: DocumentViewer, db: any): Promise<ReturnType<typeof transformDocument>[]> {
  const requested = rows.filter((row) => row.requireSignature).map((row) => row.id);
  const followed = requested.length === 0 || viewer.scope === 'all'
    ? new Set(requested)
    : new Set((await db.document.findMany({ where: { id: { in: requested }, ...signatureRequestsInScope(viewer) }, select: { id: true } })).map((d: { id: string }) => d.id));
  return rows.map((row) => {
    const document = transformDocument(row);
    if (!row.requireSignature || followed.has(row.id)) return document;
    return { ...document, requireSignature: false, signatureStatus: 'none', signerEmployeeId: null, signerName: null, sentAt: null, expiresAt: null, signedAt: null };
  });
}

/** Tells whoever asked for a signature what the signer decided. */
async function notifyUploader(row: any, actorEmployeeId: string | null | undefined, title: string, verb: string, db: any): Promise<void> {
  if (!row.uploadedByEmployeeId || row.uploadedByEmployeeId === actorEmployeeId) return;
  try {
    const uploader = await db.employee.findUnique({ where: { id: row.uploadedByEmployeeId }, select: { userId: true } });
    if (uploader?.userId) {
      await notificationService.create(uploader.userId, title, `${row.signerName ?? employeeName(row.signer) ?? 'The signer'} ${verb} ${row.name}.`, db, { type: 'info', category: 'general' });
    }
  } catch {
    // The decision is saved; a missed notice is not worth an error.
  }
}

/** Whether the caller's `document:<action>` scope covers a document owned by
 *  `ownerEmployeeId` — the scope-aware replacement for the old
 *  `role === 'ADMIN' | 'HR'` privileged-action check. */
async function scopeCoversOwner(
  req: Request,
  action: string,
  ownerEmployeeId: string | null | undefined,
): Promise<boolean> {
  const user = req.user!;
  if (user.isSuperAdmin) return true;
  const scope = await resolveWidestScope(user.userId, user.workspaceId!, 'document', action, getDb(req));
  if (!scope) return false;
  if (scope === 'all') return true;
  if (ownerEmployeeId && ownerEmployeeId === user.employeeId) return true;
  if (ownerEmployeeId && (scope === 'team' || scope === 'department')) {
    const target = await getDb(req).employee.findFirst({
      where: { id: ownerEmployeeId, workspaceId: user.workspaceId! },
      select: { managerId: true, departmentId: true },
    });
    if (scope === 'team' && target?.managerId === user.employeeId) return true;
    if (scope === 'department' && target?.departmentId && target.departmentId === user.departmentId) return true;
  }
  return false;
}

// ── GET /api/documents ───────────────────────────────────────────────────────
router.get(
  '/',
  requirePermission('document:view'),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: LIST_MAX_PAGE_SIZE }),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const { folder, ownerEmployeeId, requireSignature } = req.query as Record<string, string | undefined>;

      const viewer = await documentViewer(req, 'view');
      const where: any = { workspaceId, deletedAt: null, ...visibleDocuments(viewer) };
      if (folder) where.folder = folder;
      if (ownerEmployeeId) where.ownerEmployeeId = ownerEmployeeId;
      if (requireSignature !== undefined) where.requireSignature = requireSignature === 'true';
      if (requireSignature === 'true') where.AND = [signatureRequestsInScope(viewer)];

      const { page, limit, skip, take } = parseListPagination(req.query);
      const [total, rows] = await Promise.all([
        (db as any).document.count({ where }),
        (db as any).document.findMany({
          where,
          // `id` tiebreaker: uploadedDate can tie, so add a total-order key to
          // keep client-side multi-page assembly free of drops/duplicates.
          orderBy: [{ uploadedDate: 'desc' }, { id: 'desc' }],
          include: docInclude,
          skip,
          take,
        }),
      ]);
      const rule = expandFieldRule(getFieldRule(req, 'document', 'view'), DOCUMENT_READ_MAP);
      res.json(
        successResponse(
          filterFields(await transformForViewer(rows, viewer, db), rule, DOCUMENT_READ_ALWAYS_KEEP),
          'Documents',
          listPaginationMeta(page, limit, total),
        ),
      );
    } catch (err) {
      logApiError(req, 'documents.GET_list', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── GET /api/documents/stats ─────────────────────────────────────────────────
router.get('/stats', requirePermission('document:view'), async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const viewer = await documentViewer(req, 'view');
    const where: any = { workspaceId, deletedAt: null, folder: { not: ARCHIVED_FOLDER }, ...visibleDocuments(viewer) };

    const [total, shared, pendingReview, sizeAgg] = await Promise.all([
      (db as any).document.count({ where }),
      (db as any).document.count({ where: { ...where, visibility: { not: 'PRIVATE' } } }),
      (db as any).document.count({ where: { ...where, signatureStatus: 'AWAITING', AND: [signatureRequestsInScope(viewer)] } }),
      (db as any).document.aggregate({ where, _sum: { fileSize: true } }),
    ]);
    const totalBytes = sizeAgg._sum?.fileSize ?? 0;
    res.json(successResponse({
      total, shared, pendingReview,
      storageUsedBytes: totalBytes,
      storageUsed: formatSize(totalBytes),
    }, 'Document stats'));
  } catch (err) {
    logApiError(req, 'documents.GET_stats', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── GET /api/documents/:id ───────────────────────────────────────────────────
router.get('/:id', requirePermission('document:view'), param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const viewer = await documentViewer(req, 'view');
    const row = await (db as any).document.findFirst({ where: { id: String(req.params['id']), workspaceId, deletedAt: null, ...visibleDocuments(viewer) }, include: docInclude });
    if (!row) { res.status(404).json(errorResponse('Document not found')); return; }
    const rule = expandFieldRule(getFieldRule(req, 'document', 'view'), DOCUMENT_READ_MAP);
    const [document] = await transformForViewer([row], viewer, db);
    res.json(successResponse(filterFields(document!, rule, DOCUMENT_READ_ALWAYS_KEEP), 'Document'));
  } catch (err) {
    logApiError(req, 'documents.GET_one', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── POST /api/documents ──────────────────────────────────────────────────────
router.post(
  '/',
  requirePermission('document:create'),
  body('name').notEmpty().withMessage('name is required'),
  body('objectKey').notEmpty().withMessage('Attach a file first'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const tenantSlug = getTenantSlug(req);
      const b = req.body;

      const objectKey = String(b.objectKey);
      if (!objectKey.startsWith(`tenants/${tenantSlug}/documents/`)) {
        res.status(403).json(errorResponse('objectKey does not belong to this workspace')); return;
      }

      // Authoritative size/type come from MinIO, not the client.
      let fileSize = 0;
      let mimeType: string | null = null;
      try {
        const stat = await storageService.statObject(objectKey);
        fileSize = stat.size;
        mimeType = stat.metaData['content-type'] ?? stat.metaData['Content-Type'] ?? null;
      } catch {
        res.status(400).json(errorResponse('Uploaded file could not be found in storage')); return;
      }
      const fileType = fileTypeOf(b.name, objectKey);

      const ownerEmployeeId = b.ownerEmployeeId || req.user!.employeeId || null;
      if (ownerEmployeeId !== req.user!.employeeId && !(await scopeCoversOwner(req, 'create', ownerEmployeeId))) {
        res.status(403).json(errorResponse('You do not have permission to upload a document for this employee')); return;
      }

      const visibility = VISIBILITY_TO_DB[String(b.visibility ?? 'private').toLowerCase()] ?? 'PRIVATE';
      const folder = b.folder || 'General';
      const requireSignature = !!b.requireSignature;
      if (!mayManageLibrary(req) && (visibility !== 'PRIVATE' || folder !== 'General' || requireSignature || b.signerEmployeeId || b.signerName)) {
        res.status(403).json(errorResponse(LIBRARY_DENIED)); return;
      }

      const signerEmployeeId = b.signerEmployeeId || null;
      if (requireSignature && !signerEmployeeId && !b.signerName) {
        res.status(400).json(errorResponse('Choose who has to sign this document')); return;
      }
      if (signerEmployeeId && !(await db.employee.findFirst({ where: { id: signerEmployeeId, workspaceId, deletedAt: null }, select: { id: true } }))) {
        res.status(404).json(errorResponse('Signer not found')); return;
      }
      const data: any = {
        workspaceId,
        name: b.name,
        folder,
        ownerEmployeeId,
        uploadedByEmployeeId: req.user!.employeeId ?? null,
        visibility,
        fileType,
        fileSize,
        fileUrl: b.fileUrl ?? null,
        objectKey,
        mimeType,
        tags: Array.isArray(b.tags) ? b.tags : [],
        requireSignature,
        signatureStatus: requireSignature ? 'AWAITING' : 'NONE',
        signerEmployeeId,
        signerName: b.signerName || null,
        sentAt: requireSignature ? new Date() : null,
        expiresAt: b.expiresAt ? new Date(b.expiresAt) : null,
      };

      const row = await (db as any).document.create({ data, include: docInclude });

      if (requireSignature && signerEmployeeId) await notifySigner(signerEmployeeId, row, db);

      res.status(201).json(successResponse(transformDocument(row), 'Document uploaded'));
    } catch (err) {
      logApiError(req, 'documents.POST', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── PATCH/PUT /api/documents/:id ─────────────────────────────────────────────
const updateDocument = async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const id = String(req.params['id']);
    const existing = await (db as any).document.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) { res.status(404).json(errorResponse('Document not found')); return; }

    const isOwner = existing.ownerEmployeeId === req.user!.employeeId;
    const canManage = await scopeCoversOwner(req, 'edit', existing.ownerEmployeeId);
    if (!isOwner && !canManage) { res.status(403).json(errorResponse('Not allowed to edit this document')); return; }

    const b = req.body;
    const data: any = {};
    if (b.name !== undefined) data.name = b.name;
    if (b.folder !== undefined) data.folder = b.folder;
    if (b.visibility !== undefined) {
      data.visibility = VISIBILITY_TO_DB[String(b.visibility).toLowerCase()] ?? existing.visibility;
    }
    if (b.tags !== undefined) data.tags = Array.isArray(b.tags) ? b.tags : existing.tags;

    // A signature can be asked for, moved to someone else or called off from the edit form too.
    const wantsSignature = b.requireSignature === undefined ? existing.requireSignature : !!b.requireSignature;
    const nextSigner: string | null = b.signerEmployeeId === undefined ? existing.signerEmployeeId : b.signerEmployeeId || null;
    const signerChanged = wantsSignature && nextSigner !== existing.signerEmployeeId;
    const callsOff = existing.requireSignature && !wantsSignature;
    const asksNow = wantsSignature && (!existing.requireSignature || signerChanged);
    if (existing.signatureStatus === 'SIGNED' && (callsOff || signerChanged)) {
      res.status(400).json(errorResponse('This document is already signed, so its signature request can no longer be changed')); return;
    }
    if (asksNow) {
      if (!nextSigner) { res.status(400).json(errorResponse('Choose who has to sign this document')); return; }
      if (!(await db.employee.findFirst({ where: { id: nextSigner, workspaceId, deletedAt: null }, select: { id: true } }))) {
        res.status(404).json(errorResponse('Signer not found')); return;
      }
      Object.assign(data, { requireSignature: true, signerEmployeeId: nextSigner, signerName: null, signatureStatus: 'AWAITING', sentAt: new Date(), signedAt: null });
    } else if (callsOff) {
      Object.assign(data, { requireSignature: false, signerEmployeeId: null, signerName: null, signatureStatus: 'NONE', sentAt: null });
    }
    if (existing.signatureStatus === 'SIGNED' && b.objectKey !== undefined && b.objectKey !== existing.objectKey) {
      res.status(400).json(errorResponse('This document is signed, so its file can no longer be replaced')); return;
    }
    if (b.ownerEmployeeId !== undefined && canManage) data.ownerEmployeeId = b.ownerEmployeeId;

    // A re-upload sends a new objectKey — re-derive size/type from storage, don't trust the client.
    if (b.objectKey !== undefined && b.objectKey !== existing.objectKey) {
      const tenantSlug = getTenantSlug(req);
      const objectKey = String(b.objectKey);
      if (!objectKey.startsWith(`tenants/${tenantSlug}/documents/`)) {
        res.status(403).json(errorResponse('objectKey does not belong to this workspace')); return;
      }
      try {
        const stat = await storageService.statObject(objectKey);
        data.objectKey = objectKey;
        data.fileSize = stat.size;
        data.mimeType = stat.metaData['content-type'] ?? stat.metaData['Content-Type'] ?? null;
        data.fileType = fileTypeOf(b.name || existing.name, objectKey);
      } catch {
        res.status(400).json(errorResponse('Uploaded file could not be found in storage')); return;
      }
    }

    // Row-menu "Archive"/"Restore" send {archivedAt} / {archivedAt:null, deletedAt:null}.
    if (b.archivedAt !== undefined) {
      data.folder = b.archivedAt ? ARCHIVED_FOLDER : (existing.folder === ARCHIVED_FOLDER ? 'General' : existing.folder);
    }
    if (b.deletedAt === null && existing.deletedAt) {
      data.deletedAt = null;
    }

    const row = await (db as any).document.update({ where: { id }, data, include: docInclude });
    if (callsOff || signerChanged || b.archivedAt) await releaseSigner(existing.signerEmployeeId, existing, db);
    if (asksNow && nextSigner) await notifySigner(nextSigner, row, db);
    res.json(successResponse(transformDocument(row), 'Document updated'));
  } catch (err) {
    logApiError(req, 'documents.UPDATE', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
};
router.patch('/:id', requirePermission('document:edit'), param('id').notEmpty(), validateRequest, updateDocument);
router.put('/:id', requirePermission('document:edit'), param('id').notEmpty(), validateRequest, updateDocument);

// ── POST /api/documents/:id/duplicate ────────────────────────────────────────
router.post('/:id/duplicate', requirePermission('document:create'), param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const id = String(req.params['id']);
    const existing = await (db as any).document.findFirst({ where: { id, workspaceId, deletedAt: null, ...visibleDocuments(await documentViewer(req, 'view')) } });
    if (!existing) { res.status(404).json(errorResponse('Document not found')); return; }

    const row = await (db as any).document.create({
      data: {
        workspaceId,
        name: `${existing.name} (copy)`,
        folder: existing.folder,
        // The copy belongs to whoever made it, so it starts out private to them.
        ownerEmployeeId: req.user!.employeeId ?? existing.ownerEmployeeId,
        uploadedByEmployeeId: req.user!.employeeId ?? null,
        visibility: 'PRIVATE',
        fileType: existing.fileType,
        fileSize: existing.fileSize,
        fileUrl: existing.fileUrl,
        objectKey: existing.objectKey,
        mimeType: existing.mimeType,
        tags: existing.tags,
        requireSignature: false,
        signatureStatus: 'NONE',
      },
      include: docInclude,
    });
    res.status(201).json(successResponse(transformDocument(row), 'Document duplicated'));
  } catch (err) {
    logApiError(req, 'documents.duplicate', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── POST /api/documents/:id/sign ─────────────────────────────────────────────
router.post('/:id/sign', requirePermission('document:view'), param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const id = String(req.params['id']);
    const existing = await (db as any).document.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) { res.status(404).json(errorResponse('Document not found')); return; }
    if (existing.signatureStatus !== 'AWAITING') { res.status(400).json(errorResponse('Document is not awaiting signature')); return; }

    // Nobody signs for a colleague. A signer without an account here (name only) is recorded by whoever manages the document.
    const maySign = existing.signerEmployeeId
      ? existing.signerEmployeeId === req.user!.employeeId
      : hasPermission(req.user!, 'document:edit') && (await scopeCoversOwner(req, 'edit', existing.ownerEmployeeId));
    if (!maySign) { res.status(403).json(errorResponse('You are not the assigned signer')); return; }

    const row = await (db as any).document.update({
      where: { id },
      data: { signatureStatus: 'SIGNED', signedAt: new Date() },
      include: docInclude,
    });
    void notifyUploader(row, req.user!.employeeId, 'Document signed', 'signed', db);
    await clearSignatureNotices(req.user!.userId, existing, db);
    res.json(successResponse(transformDocument(row), 'Document signed'));
  } catch (err) {
    logApiError(req, 'documents.sign', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── POST /api/documents/:id/decline ──────────────────────────────────────────
router.post('/:id/decline', requirePermission('document:view'), param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const id = String(req.params['id']);
    const existing = await (db as any).document.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) { res.status(404).json(errorResponse('Document not found')); return; }
    if (existing.signatureStatus !== 'AWAITING') { res.status(400).json(errorResponse('Document is not awaiting signature')); return; }

    // Nobody signs for a colleague. A signer without an account here (name only) is recorded by whoever manages the document.
    const maySign = existing.signerEmployeeId
      ? existing.signerEmployeeId === req.user!.employeeId
      : hasPermission(req.user!, 'document:edit') && (await scopeCoversOwner(req, 'edit', existing.ownerEmployeeId));
    if (!maySign) { res.status(403).json(errorResponse('You are not the assigned signer')); return; }

    const row = await (db as any).document.update({ where: { id }, data: { signatureStatus: 'DECLINED' }, include: docInclude });
    void notifyUploader(row, req.user!.employeeId, 'Signature declined', 'declined to sign', db);
    await clearSignatureNotices(req.user!.userId, existing, db);
    res.json(successResponse(transformDocument(row), 'Signature declined'));
  } catch (err) {
    logApiError(req, 'documents.decline', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── POST /api/documents/:id/remind — nudge the signer, or ask again after a decline ──
router.post('/:id/remind', requirePermission('document:edit'), param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const id = String(req.params['id']);
    const existing = await (db as any).document.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) { res.status(404).json(errorResponse('Document not found')); return; }
    if (existing.signatureStatus === 'DECLINED' && existing.signerEmployeeId) {
      await (db as any).document.update({ where: { id }, data: { signatureStatus: 'AWAITING', sentAt: new Date(), signedAt: null } });
      await notifySigner(existing.signerEmployeeId, existing, db);
      res.json(successResponse(null, 'Signature requested again')); return;
    }
    if (existing.signatureStatus !== 'AWAITING' || !existing.signerEmployeeId) {
      res.status(400).json(errorResponse('Document has no pending signer to remind')); return;
    }
    const signerEmployee = await (db as any).employee.findFirst({ where: { id: existing.signerEmployeeId, workspaceId }, select: { userId: true } });
    if (signerEmployee?.userId) {
      await notificationService.create(
        signerEmployee.userId,
        'Signature reminder',
        `Reminder: ${existing.name} is still awaiting your signature.`,
        db,
        { type: 'warning', category: 'general', actionUrl: signLink(existing.id) },
      );
    }
    res.json(successResponse(null, 'Reminder sent'));
  } catch (err) {
    logApiError(req, 'documents.remind', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

// ── POST /api/documents/bulk ─────────────────────────────────────────────────
router.post(
  '/bulk',
  requirePermission('document:delete'),
  body('ids').isArray({ min: 1 }).withMessage('ids must be a non-empty array'),
  body('action').isIn(['delete', 'archive', 'restore']).withMessage('Unsupported bulk action'),
  validateRequest,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const db = getDb(req);
      const workspaceId = req.user!.workspaceId!;
      const { ids, action } = req.body as { ids: string[]; action: string };

      let data: any;
      if (action === 'delete') data = { deletedAt: new Date() };
      else if (action === 'archive') data = { folder: ARCHIVED_FOLDER };
      else data = { deletedAt: null };

      // Constrain the bulk mutation to documents within the caller's row-scope
      // so a narrow-scope holder can't delete/archive documents they can't see.
      const viewer = await documentViewer(req, action === 'delete' ? 'delete' : 'edit');
      const result = await (db as any).document.updateMany({ where: { id: { in: ids }, workspaceId, ...documentsInScope(viewer) }, data });
      res.json(successResponse({ count: result.count }, `${result.count} document(s) updated`));
    } catch (err) {
      logApiError(req, 'documents.bulk', err);
      res.status(500).json(errorResponse('Internal server error'));
    }
  },
);

// ── DELETE /api/documents/:id ────────────────────────────────────────────────
router.delete('/:id', requirePermission('document:delete'), param('id').notEmpty(), validateRequest, async (req: Request, res: Response): Promise<void> => {
  try {
    const db = getDb(req);
    const workspaceId = req.user!.workspaceId!;
    const id = String(req.params['id']);
    const existing = await (db as any).document.findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) { res.status(404).json(errorResponse('Document not found')); return; }

    const isOwner = existing.ownerEmployeeId === req.user!.employeeId;
    const canManage = await scopeCoversOwner(req, 'delete', existing.ownerEmployeeId);
    if (!isOwner && !canManage) { res.status(403).json(errorResponse('Not allowed to delete this document')); return; }

    await (db as any).document.update({ where: { id }, data: { deletedAt: new Date() } });
    res.json(successResponse(null, 'Document deleted'));
  } catch (err) {
    logApiError(req, 'documents.DELETE', err);
    res.status(500).json(errorResponse('Internal server error'));
  }
});

export default router;
