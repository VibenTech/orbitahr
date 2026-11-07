import { Router, type Request, type Response, type NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { masterPrisma } from '../db';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { requirePlatformAreaPermission } from '../middleware/requirePlatformPermission';
import { platformFail, platformOk } from '../utils/platformJson';
import { sendPlatformMail } from '../services/mailer';

const router = Router();
router.use(requirePlatformAuth, requirePlatformAreaPermission('templates'));
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);

/** Keep email markup intentionally constrained, including styles, to avoid scriptable content. */
export function sanitizeEmailHtml(input: string): string {
  let html = input
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|iframe|object|embed|form|input|button|video|audio|svg|math)[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|iframe|object|embed|form|input|button|video|audio|svg|math)\b[^>]*\/?>/gi, '');
  const allowedTags = new Set(['a','b','blockquote','br','caption','div','em','h1','h2','h3','hr','i','img','li','ol','p','span','strong','table','tbody','td','th','thead','tr','u','ul']);
  html = html.replace(/<\/?([a-z0-9-]+)\b([^>]*)>/gi, (whole, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!allowedTags.has(tag)) return '';
    const closing = whole.startsWith('</');
    if (closing) return `</${tag}>`;
    const attrs: string[] = [];
    for (const match of rawAttrs.matchAll(/([a-zA-Z-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      const name = String(match[1]).toLowerCase();
      const value = String(match[2] ?? match[3] ?? match[4] ?? '');
      if (name.startsWith('on') || name === 'srcdoc') continue;
      if (name === 'style') {
        const safeStyles = value.split(';').map((item) => item.trim()).filter((item) => /^(color|background-color|font-family|font-size|font-weight|line-height|text-align|text-decoration|padding|margin|border|border-radius|width|max-width|height|display)\s*:\s*[-#(),.%\w\s]+$/i.test(item) && !/url\s*\(|expression|javascript/i.test(item));
        if (safeStyles.length) attrs.push(`style="${escapeHtml(safeStyles.join('; '))}"`);
      } else if (['href','src','alt','title','width','height','colspan','rowspan','align','target','rel'].includes(name)) {
        const isUrl = name === 'href' || name === 'src';
        if (isUrl && !/^(https:\/\/|mailto:|\/)/i.test(value)) continue;
        attrs.push(`${name}="${escapeHtml(value)}"`);
      }
    }
    if (tag === 'a' && attrs.some((attr) => attr.startsWith('target=')) && !attrs.some((attr) => attr.startsWith('rel='))) attrs.push('rel="noopener noreferrer"');
    return `<${tag}${attrs.length ? ` ${attrs.join(' ')}` : ''}${['br','hr','img'].includes(tag) ? ' /' : ''}>`;
  });
  return html;
}

function renderVariables(value: string, variables: Record<string, string>): string {
  return value.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_match, key: string) => escapeHtml(variables[key] ?? ''));
}

function renderPlainVariables(value: string, variables: Record<string, string>): string {
  return value.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_match, key: string) => variables[key] ?? '');
}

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
    if (candidate['required'] !== undefined && typeof candidate['required'] !== 'boolean') return { variables: null, error: `The required setting for ${key} must be boolean` };
    seen.add(key);
    variables.push({ key, label, required: candidate['required'] === true });
  }
  return { variables };
}

function checkVariableReferences(fields: string[], variables: Array<{ key: string }>): string | null {
  const allowed = new Set(variables.map((item) => item.key));
  for (const field of fields) {
    for (const [, key] of field.matchAll(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g)) {
      if (!allowed.has(key!)) return `Add “${key}” to the template variable list or remove that placeholder`;
    }
  }
  return null;
}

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
    const subject = renderPlainVariables(template.subject, safeVars).slice(0, 250);
    const preheader = template.previewText ? renderPlainVariables(template.previewText, safeVars).slice(0, 250) : '';
    const preheaderHtml = preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all">${escapeHtml(preheader)}</div>` : '';
    const html = preheaderHtml + renderVariables(sanitizeEmailHtml(template.htmlBody), safeVars);
    const text = template.textBody ? renderPlainVariables(template.textBody, safeVars) : undefined;
    const redactedValues = Object.fromEntries(Object.keys(safeVars).map((key) => [key, '[redacted]']));
    const logPreviewHtml = preheaderHtml + renderVariables(sanitizeEmailHtml(template.htmlBody), redactedValues);
    const logPreviewText = template.textBody ? renderPlainVariables(template.textBody, redactedValues) : undefined;
    const result = await sendPlatformMail({ to: recipient, subject, html, text, type: 'TEMPLATE', metadata: { templateId: template.id, templateKey: template.key }, logPreviewHtml, logPreviewText });
    if (!result.success) { platformFail(res, 502, result.error ?? 'Email could not be sent'); return; }
    platformOk(res, { sent: true, messageId: result.messageId ?? randomUUID() }, 202);
  } catch (error) { next(error); }
});

export default router;
