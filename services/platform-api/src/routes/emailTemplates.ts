import { Router, type Request, type Response, type NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { masterPrisma } from '../db';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { requirePlatformAreaPermission } from '../middleware/requirePlatformPermission';
import { platformFail, platformOk } from '../utils/platformJson';
import { sendPlatformMail } from '../services/mailer';
import { escapeHtml, renderPlainVariables, renderTemplateHtml, sanitizeEmailHtml } from '../services/emailTemplateHtml';
import { DEFAULT_EMAIL_LOGO_URL, EMAIL_LOGO_VARIABLE, isAllowedEmailImageUrl } from '@orbitahr/shared-types';
import { getConfiguredEmailLogoUrl, getEmailLogoUrl, setEmailLogoUrl } from '../services/emailBranding';
import { decodeImageDataUrl } from '../services/mediaUpload';
import { cmsMediaStorage } from '../services/cmsMediaStorage';

export { sanitizeEmailHtml };

const router = Router();
router.use(requirePlatformAuth, requirePlatformAreaPermission('templates'));
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function normalizeVariables(value: unknown): { variables: Array<{ key: string; label: string; required: boolean }> | null; error?: string } {
  if (!Array.isArray(value) || value.length > 40) return { variables: null, error: 'Variables must be a list of at most 40 fields' };
  const variables: Array<{ key: string; label: string; required: boolean }> = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== 'object') return { variables: null, error: 'Each variable needs a key and label' };
    const candidate = item as Record<string, unknown>;
    const key = typeof candidate['key'] === 'string' ? candidate['key'].trim() : '';
    const label = typeof candidate['label'] === 'string' ? candidate['label'].trim() : key;
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(key) || !label || label.length > 100 || seen.has(key)) {
      return { variables: null, error: 'Variable keys must be unique letters/numbers/underscores and labels must be 1–100 characters' };
    }
    if (SYSTEM_VARIABLES.includes(key)) return { variables: null, error: `“${key}” is filled in automatically — remove it from the variable list` };
    if (candidate['required'] !== undefined && typeof candidate['required'] !== 'boolean') return { variables: null, error: `The required setting for ${key} must be boolean` };
    seen.add(key);
    variables.push({ key, label, required: candidate['required'] === true });
  }
  return { variables };
}

const SYSTEM_VARIABLES = [EMAIL_LOGO_VARIABLE];

function checkVariableReferences(fields: string[], variables: Array<{ key: string }>): string | null {
  // Built-in variables are filled automatically at send time and need no declaration.
  const allowed = new Set([...variables.map((item) => item.key), ...SYSTEM_VARIABLES]);
  for (const field of fields) {
    for (const [, key] of field.matchAll(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g)) {
      if (!allowed.has(key!)) return `Add “${key}” to the template variable list or remove that placeholder`;
    }
  }
  return null;
}

// ── Brand logo (used by every branded email) ────────────────────────────────
router.get('/branding', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const logoUrl = await getConfiguredEmailLogoUrl();
    platformOk(res, { logoUrl, defaultLogoUrl: DEFAULT_EMAIL_LOGO_URL, effectiveLogoUrl: logoUrl ?? DEFAULT_EMAIL_LOGO_URL });
  } catch (error) { next(error); }
});

router.put('/branding', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const raw = req.body?.logoUrl;
    if (raw !== null && (typeof raw !== 'string' || !isAllowedEmailImageUrl(raw.trim()) || raw.length > 2000)) {
      platformFail(res, 400, 'Choose an uploaded image or enter an https image URL'); return;
    }
    const logoUrl = await setEmailLogoUrl(raw === null ? null : raw.trim());
    platformOk(res, { logoUrl, defaultLogoUrl: DEFAULT_EMAIL_LOGO_URL, effectiveLogoUrl: logoUrl ?? DEFAULT_EMAIL_LOGO_URL });
  } catch (error) { next(error); }
});

// ── Images (stored in the shared media library, published so email clients can load them) ──
const imageSelect = { id: true, filename: true, mimeType: true, sizeBytes: true, width: true, height: true, altText: true, createdAt: true } as const;
const withImageUrl = <T extends { id: string }>(asset: T) => ({ ...asset, url: `/api/public/content/media/${asset.id}` });

router.get('/images', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query['q'] === 'string' ? req.query['q'].trim().slice(0, 100) : '';
    const assets = await masterPrisma.cmsMediaAsset.findMany({
      where: { publishedAt: { not: null }, ...(q ? { OR: [{ filename: { contains: q, mode: 'insensitive' } }, { altText: { contains: q, mode: 'insensitive' } }] } : {}) },
      orderBy: { createdAt: 'desc' }, take: 60, select: imageSelect,
    });
    platformOk(res, assets.map(withImageUrl));
  } catch (error) { next(error); }
});

router.post('/images', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const filename = typeof body['filename'] === 'string' ? body['filename'].trim().replace(/[\\/\0]/g, '').slice(0, 180) : '';
    if (!filename) { platformFail(res, 400, 'Choose a PNG, JPEG, WebP, or GIF image'); return; }
    const decoded = decodeImageDataUrl(body['dataUrl']);
    if (!decoded.ok) { platformFail(res, decoded.status, decoded.message); return; }
    const altText = typeof body['altText'] === 'string' ? body['altText'].slice(0, 300) : '';
    const adminId = (req as Request & { platformAdmin?: { adminId: string } }).platformAdmin?.adminId ?? null;
    const id = randomUUID();
    const storageKey = cmsMediaStorage.isConfigured() ? `email/${id}` : null;
    if (storageKey) await cmsMediaStorage.put(storageKey, filename, decoded.mime, decoded.data);
    try {
      const asset = await masterPrisma.cmsMediaAsset.create({
        data: { id, filename, mimeType: decoded.mime, sizeBytes: decoded.data.length, altText, data: storageKey ? null : decoded.data, storageKey, createdByAdminId: adminId, publishedAt: new Date() },
        select: imageSelect,
      });
      platformOk(res, withImageUrl(asset), 201);
    } catch (error) {
      if (storageKey) await cmsMediaStorage.delete(storageKey).catch(() => null);
      throw error;
    }
  } catch (error) { next(error); }
});

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try { platformOk(res, await masterPrisma.emailTemplate.findMany({ orderBy: [{ category: 'asc' }, { updatedAt: 'desc' }] })); }
  catch (error) { next(error); }
});

router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, key, subject, htmlBody, textBody, previewText, category, description, blocks, variables } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim() || typeof subject !== 'string' || !subject.trim() || typeof htmlBody !== 'string') {
      platformFail(res, 400, 'Name, subject, and HTML body are required'); return;
    }
    const normalizedKey = (typeof key === 'string' && key.trim() ? key : name).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!normalizedKey) { platformFail(res, 400, 'Template key is invalid'); return; }
    if (await masterPrisma.emailTemplate.findUnique({ where: { key: normalizedKey }, select: { id: true } })) { platformFail(res, 409, 'A template with this key already exists'); return; }
    const normalizedVariables = normalizeVariables(variables ?? []);
    if (!normalizedVariables.variables) { platformFail(res, 400, normalizedVariables.error!); return; }
    const invalidReference = checkVariableReferences([subject, htmlBody, typeof textBody === 'string' ? textBody : '', typeof previewText === 'string' ? previewText : ''], normalizedVariables.variables);
    if (invalidReference) { platformFail(res, 400, invalidReference); return; }
    const template = await masterPrisma.emailTemplate.create({ data: {
      key: normalizedKey, name: name.trim().slice(0, 120), subject: subject.trim().slice(0, 250),
      htmlBody: sanitizeEmailHtml(htmlBody), textBody: typeof textBody === 'string' ? textBody.slice(0, 100_000) : null,
      previewText: typeof previewText === 'string' ? previewText.slice(0, 250) : null,
      category: typeof category === 'string' ? category.slice(0, 40) : 'GENERAL',
      description: typeof description === 'string' ? description.slice(0, 500) : null,
      blocks: blocks ?? [], variables: normalizedVariables.variables,
    } });
    platformOk(res, template, 201);
  } catch (error) { next(error); }
});

router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = String(req.params['id']);
    const current = await masterPrisma.emailTemplate.findUnique({ where: { id } });
    if (!current) { platformFail(res, 404, 'Email template not found'); return; }
    const body = req.body ?? {};
    const normalizedVariables = body.variables === undefined ? null : normalizeVariables(body.variables);
    if (normalizedVariables && !normalizedVariables.variables) { platformFail(res, 400, normalizedVariables.error!); return; }
    const nextSubject = typeof body.subject === 'string' ? body.subject : current.subject;
    const nextHtmlBody = typeof body.htmlBody === 'string' ? sanitizeEmailHtml(body.htmlBody) : current.htmlBody;
    const nextTextBody = typeof body.textBody === 'string' ? body.textBody : current.textBody ?? '';
    const nextPreviewText = typeof body.previewText === 'string' ? body.previewText : current.previewText ?? '';
    const nextVariables = normalizedVariables?.variables ?? (Array.isArray(current.variables) ? current.variables as Array<{ key: string }> : []);
    const invalidReference = checkVariableReferences([nextSubject, nextHtmlBody, nextTextBody, nextPreviewText], nextVariables);
    if (invalidReference) { platformFail(res, 400, invalidReference); return; }
    const nextVersion = current.version + 1;
    const template = await masterPrisma.$transaction(async (tx) => {
      await tx.emailTemplateRevision.create({ data: { templateId: id, version: current.version, snapshot: current as object } });
      return tx.emailTemplate.update({ where: { id }, data: {
        ...(typeof body.name === 'string' ? { name: body.name.trim().slice(0, 120) } : {}),
        ...(typeof body.subject === 'string' ? { subject: body.subject.trim().slice(0, 250) } : {}),
        ...(typeof body.previewText === 'string' ? { previewText: body.previewText.slice(0, 250) } : {}),
        ...(typeof body.htmlBody === 'string' ? { htmlBody: sanitizeEmailHtml(body.htmlBody) } : {}),
        ...(typeof body.textBody === 'string' ? { textBody: body.textBody.slice(0, 100_000) } : {}),
        ...(typeof body.category === 'string' ? { category: body.category.slice(0, 40) } : {}),
        ...(typeof body.description === 'string' ? { description: body.description.slice(0, 500) } : {}),
        ...(body.blocks !== undefined ? { blocks: body.blocks } : {}),
        ...(normalizedVariables ? { variables: normalizedVariables.variables! } : {}),
        version: nextVersion,
        status: 'DRAFT',
        publishedAt: null,
      } });
    });
    platformOk(res, template);
  } catch (error) { next(error); }
});

router.post('/:id/publish', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const template = await masterPrisma.emailTemplate.update({ where: { id: String(req.params['id']) }, data: { status: 'PUBLISHED', publishedAt: new Date() } });
    platformOk(res, template);
  } catch (error) { next(error); }
});

router.post('/:id/archive', async (req: Request, res: Response, next: NextFunction) => {
  try { platformOk(res, await masterPrisma.emailTemplate.update({ where: { id: String(req.params['id']) }, data: { status: 'ARCHIVED' } })); }
  catch (error) { next(error); }
});

router.post('/:id/send', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const recipient = typeof req.body?.recipient === 'string' ? req.body.recipient.trim() : '';
    if (!emailPattern.test(recipient)) { platformFail(res, 400, 'Enter one valid recipient email address'); return; }
    const template = await masterPrisma.emailTemplate.findUnique({ where: { id: String(req.params['id']) } });
    if (!template || template.status !== 'PUBLISHED') { platformFail(res, 409, 'Publish this template before sending'); return; }
    const vars = req.body?.variables === undefined ? {} : req.body.variables;
    if (!vars || typeof vars !== 'object' || Array.isArray(vars)) { platformFail(res, 400, 'Variable values must be an object keyed by variable name'); return; }
    const variableValues = vars as Record<string, unknown>;
    const allowedVariables = Array.isArray(template.variables) ? template.variables as Array<{ key: string; required?: boolean; label?: string }> : [];
    const allowedKeys = new Set(allowedVariables.map((item) => item.key));
    const unexpectedKey = Object.keys(variableValues).find((key) => !allowedKeys.has(key));
    if (unexpectedKey) { platformFail(res, 400, `“${unexpectedKey}” is not a variable in this template`); return; }
    const safeVars: Record<string, string> = {};
    for (const variable of allowedVariables) {
      const raw = variableValues[variable.key];
      if (raw !== undefined && (typeof raw !== 'string' || raw.length > 2000)) { platformFail(res, 400, `${variable.label || variable.key} must be text up to 2,000 characters`); return; }
      const value = typeof raw === 'string' ? raw : '';
      if (variable.required && !value.trim()) { platformFail(res, 400, `${variable.label || variable.key} is required`); return; }
      safeVars[variable.key] = value;
    }
    safeVars[EMAIL_LOGO_VARIABLE] = await getEmailLogoUrl();
    const subject = renderPlainVariables(template.subject, safeVars).slice(0, 250);
    const preheader = template.previewText ? renderPlainVariables(template.previewText, safeVars).slice(0, 250) : '';
    const preheaderHtml = preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all">${escapeHtml(preheader)}</div>` : '';
    const html = preheaderHtml + renderTemplateHtml(template.htmlBody, safeVars);
    const text = template.textBody ? renderPlainVariables(template.textBody, safeVars) : undefined;
    const redactedValues: Record<string, string> = { ...Object.fromEntries(Object.keys(safeVars).map((key) => [key, '[redacted]'])), [EMAIL_LOGO_VARIABLE]: safeVars[EMAIL_LOGO_VARIABLE]! };
    const logPreviewHtml = preheaderHtml + renderTemplateHtml(template.htmlBody, redactedValues);
    const logPreviewText = template.textBody ? renderPlainVariables(template.textBody, redactedValues) : undefined;
    const result = await sendPlatformMail({ to: recipient, subject, html, text, type: 'TEMPLATE', metadata: { templateId: template.id, templateKey: template.key }, logPreviewHtml, logPreviewText });
    if (!result.success) { platformFail(res, 502, result.error ?? 'Email could not be sent'); return; }
    platformOk(res, { sent: true, messageId: result.messageId ?? randomUUID() }, 202);
  } catch (error) { next(error); }
});

export default router;
