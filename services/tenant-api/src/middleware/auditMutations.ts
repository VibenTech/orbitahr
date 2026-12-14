import type { NextFunction, Request, Response } from 'express';
import { auditService, type AuditAction } from '../services/auditService';
import { getDb } from '../utils/getDb';

/**
 * Records every successful change in the audit log, so a module is covered
 * without remembering to log. A handler that writes its own, more specific
 * entry (through `auditService.fromReq`) is left alone.
 *
 * Only the names of the fields sent are kept, never their values: requests
 * carry salaries, passwords and medical notes.
 */

/** Personal or high-volume traffic that says nothing about who changed which record. */
const SKIPPED = new Set(['auth', 'notifications', 'communication', 'dashboard', 'uploads', 'internal', 'public', 'biometric/iclock']);
/** Actions inside audited modules that don't change a record: reading, reacting, trying something out. */
const SKIPPED_VERBS = new Set(['view', 'react', 'reactions', 'preview', 'validate', 'test', 'read']);

const VERB_ACTIONS: Record<string, AuditAction> = {
  archive: 'Archive',
  restore: 'Restore',
  export: 'Export',
  delete: 'Delete',
  duplicate: 'Create',
  generate: 'Create',
  import: 'Create',
};

const SENSITIVE = /^(payroll|salary|employee-compensation|tax-schemes|roles|positions|settings|workspaces|trash)/;
const isId = (segment: string): boolean => /^(c[a-z0-9]{20,}|[0-9a-f]{8}-[0-9a-f-]{27})$/i.test(segment);

function describe(req: Request, segments: string[]): { action: AuditAction; verbs: string[] } {
  const verbs = segments.slice(1).filter((segment) => !isId(segment));
  if (req.method === 'DELETE') return { action: 'Delete', verbs };
  const verb = verbs[verbs.length - 1];
  const bulk = verb === 'bulk' ? String((req.body as { action?: unknown } | undefined)?.action ?? '') : undefined;
  if (bulk) verbs.push(bulk);
  const named = VERB_ACTIONS[bulk ?? verb ?? ''];
  if (named) return { action: named, verbs };
  return { action: req.method === 'POST' && !segments.slice(1).some(isId) && verbs.length === 0 ? 'Create' : 'Update', verbs };
}

export function auditMutations(req: Request, res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();

  // Routers rewrite req.url as they match, so the path is read now.
  const segments = req.originalUrl.split('?')[0]!.split('/').filter(Boolean).slice(1);
  const resource = segments[0] ?? '';
  if (!resource || SKIPPED.has(resource) || SKIPPED.has(segments.slice(0, 2).join('/')) || segments.some((s) => SKIPPED_VERBS.has(s))) return next();

  let createdId: string | undefined;
  const json = res.json.bind(res);
  res.json = (payload: unknown) => {
    const id = (payload as { data?: { id?: unknown } } | null)?.data?.id;
    if (typeof id === 'string') createdId = id;
    return json(payload);
  };

  res.on('finish', () => {
    if (res.statusCode >= 300 || !req.user || auditService.isRecorded(req)) return;
    const { action, verbs } = describe(req, segments);
    const id = segments.find(isId) ?? createdId;
    const fields = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? Object.keys(req.body as object).slice(0, 40) : [];
    const what = [resource, ...verbs].join(' / ');
    void auditService.log(
      getDb(req),
      auditService.fromReq(req),
      action,
      resource,
      id,
      `${action} ${what}${fields.length ? ` (${fields.join(', ')})` : ''}`,
      action === 'Delete' || SENSITIVE.test(resource) ? 'WARNING' : 'INFO',
    );
  });
  next();
}
