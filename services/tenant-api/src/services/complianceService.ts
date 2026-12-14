import { PrismaClient } from '@prisma/tenant-client';

/**
 * Compliance module service.
 *
 * Backs the tenant-web Compliance page (policies, documents, trainings,
 * certifications, audit findings, reports + an aggregated overview).
 * Everything is workspace-scoped and soft-deleted via `deletedAt`.
 *
 * The legacy legal-entity / visa / GDPR / tax-form service that used to live
 * here was never mounted and has been retired in favour of this module.
 */

type Db = any;

/* ----------------------------------------------------------------------------
 * Small helpers
 * -------------------------------------------------------------------------- */

const iso = (d: any): string | null => (d ? new Date(d).toISOString() : null);
const dateOnly = (d: any): string | null =>
  d ? new Date(d).toISOString().slice(0, 10) : null;
const toNum = (d: any): number => (d == null ? 0 : Number(d));

/** A client-correctable input problem — routes answer it with 400, not 500. */
export class ComplianceValidationError extends Error {
  readonly statusCode = 400;
}

function parseDate(v: any): Date | null {
  if (v === undefined || v === null || v === '') return null;
  const d = new Date(v);
  if (isNaN(d.getTime())) throw new ComplianceValidationError('Enter a valid date');
  return d;
}

/** A whole number of people, findings or similar. */
function toCount(v: any, label: string): number {
  const n = v === '' || v == null ? 0 : Number(v);
  if (!Number.isInteger(n) || n < 0) throw new ComplianceValidationError(`${label} must be a whole number, zero or more`);
  return n;
}

function toPercent(v: any): number {
  const n = toNum(v);
  if (!(n >= 0 && n <= 100)) throw new ComplianceValidationError('Acknowledged must be from 0 to 100%');
  return n;
}

/** Matches a label whatever its letter case; anything else is refused. */
function oneOf(v: any, allowed: readonly string[], label: string): string {
  const match = allowed.find((option) => option.toLowerCase() === String(v).toLowerCase().replace(/_/g, ' '));
  if (!match) throw new ComplianceValidationError(`${label} must be one of: ${allowed.join(', ')}`);
  return match;
}

/** Links are opened by whoever clicks them, so only web addresses and our own uploads are accepted. */
function toFileUrl(v: any): string | null {
  if (!v) return null;
  if (!/^(https?:\/\/|\/)/i.test(String(v).trim())) throw new ComplianceValidationError('File link must start with http:// or https://');
  return String(v).trim();
}

/** Derive a Valid | Expiring | Expired label from an expiry date. */
function expiryStatus(expiresAt: Date | null): 'Valid' | 'Expiring' | 'Expired' {
  if (!expiresAt) return 'Valid';
  const now = new Date();
  const diffDays = Math.ceil((expiresAt.getTime() - now.getTime()) / 86_400_000);
  if (diffDays < 0) return 'Expired';
  if (diffDays <= 45) return 'Expiring';
  return 'Valid';
}

function docStatus(expiresAt: Date | null): 'Active' | 'Expiring' | 'Expired' {
  const s = expiryStatus(expiresAt);
  return s === 'Valid' ? 'Active' : s;
}

/* ----------------------------------------------------------------------------
 * Transforms (DB row → frontend shape)
 * -------------------------------------------------------------------------- */

export function transformPolicy(r: any) {
  return {
    id: r.id,
    name: r.name,
    category: (r.category ?? '').toLowerCase(),
    version: r.version,
    effectiveDate: dateOnly(r.effectiveDate),
    status: (r.status ?? 'ACTIVE').toLowerCase(),
    acknowledged: toNum(r.acknowledgedPercent),
    acknowledgedPercent: toNum(r.acknowledgedPercent),
    ownerId: r.ownerId ?? null,
    body: r.body ?? null,
    requireAck: r.requireAck,
    frequency: r.frequency ?? null,
    description: r.description ?? null,
    requirements: r.requirements ?? null,
    lastChecked: iso(r.lastCheckedAt),
    lastCheckedAt: iso(r.lastCheckedAt),
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
    deletedAt: iso(r.deletedAt),
  };
}

export function transformDocument(r: any) {
  return {
    id: r.id,
    name: r.name,
    type: r.docType ?? 'PDF',
    docType: r.docType ?? 'PDF',
    category: r.category ?? null,
    fileUrl: r.fileUrl ?? null,
    size: r.sizeLabel ?? '—',
    sizeLabel: r.sizeLabel ?? null,
    status: docStatus(r.expiresAt),
    expires: dateOnly(r.expiresAt),
    expiresAt: iso(r.expiresAt),
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
    deletedAt: iso(r.deletedAt),
  };
}

export function transformTraining(r: any) {
  return {
    id: r.id,
    name: r.name,
    category: r.category ?? null,
    mandatory: r.mandatory,
    assigned: r.assignedCount ?? 0,
    completed: r.completedCount ?? 0,
    assignedCount: r.assignedCount ?? 0,
    completedCount: r.completedCount ?? 0,
    due: dateOnly(r.dueDate),
    dueDate: iso(r.dueDate),
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
    deletedAt: iso(r.deletedAt),
  };
}

export function transformCertification(r: any) {
  return {
    id: r.id,
    userId: r.userId ?? null,
    employee: r.employeeName,
    employeeName: r.employeeName,
    certification: r.name,
    name: r.name,
    issuer: r.issuer ?? null,
    issued: dateOnly(r.issuedAt),
    issuedAt: iso(r.issuedAt),
    expiry: dateOnly(r.expiresAt),
    expiresAt: iso(r.expiresAt),
    status: expiryStatus(r.expiresAt),
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
    deletedAt: iso(r.deletedAt),
  };
}

export function transformFinding(r: any) {
  return {
    id: r.id,
    title: r.title,
    category: r.category ?? null,
    severity: r.severity ?? 'Medium',
    status: r.status ?? 'Open',
    ownerId: r.ownerId ?? null,
    owner: r.ownerName ?? null,
    ownerName: r.ownerName ?? null,
    due: dateOnly(r.dueDate),
    dueDate: iso(r.dueDate),
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
    deletedAt: iso(r.deletedAt),
  };
}

export function transformReport(r: any) {
  return {
    id: r.id,
    title: r.title,
    period: r.period ?? null,
    findings: r.findingsCount ?? 0,
    findingsCount: r.findingsCount ?? 0,
    status: r.status ?? 'Draft',
    fileUrl: r.fileUrl ?? null,
    date: dateOnly(r.generatedAt),
    generatedAt: iso(r.generatedAt),
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
    deletedAt: iso(r.deletedAt),
  };
}

/* ----------------------------------------------------------------------------
 * Input mappers (frontend body → prisma data)
 * -------------------------------------------------------------------------- */

const POLICY_STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED'];

function policyInput(b: any, isCreate: boolean): any {
  const data: any = {};
  if (b.name !== undefined) data.name = b.name;
  if (b.category !== undefined) data.category = String(b.category).toLowerCase();
  if (b.version !== undefined) data.version = b.version || '1.0';
  if (b.effectiveDate !== undefined) data.effectiveDate = parseDate(b.effectiveDate) ?? new Date();
  if (b.status !== undefined) {
    const s = String(b.status).toUpperCase();
    data.status = POLICY_STATUSES.includes(s) ? s : 'ACTIVE';
  }
  if (b.acknowledged !== undefined) data.acknowledgedPercent = toPercent(b.acknowledged);
  if (b.acknowledgedPercent !== undefined) data.acknowledgedPercent = toPercent(b.acknowledgedPercent);
  if (b.ownerId !== undefined) data.ownerId = b.ownerId || null;
  if (b.body !== undefined) data.body = b.body || null;
  if (b.requireAck !== undefined) data.requireAck = Boolean(b.requireAck);
  if (b.frequency !== undefined) data.frequency = b.frequency || null;
  if (b.description !== undefined) data.description = b.description || null;
  if (b.requirements !== undefined) data.requirements = b.requirements || null;
  if (b.lastCheckedAt !== undefined) data.lastCheckedAt = parseDate(b.lastCheckedAt);
  if (isCreate) {
    if (data.effectiveDate === undefined) data.effectiveDate = new Date();
    if (data.status === undefined) data.status = 'ACTIVE';
  }
  return data;
}

function documentInput(b: any): any {
  const data: any = {};
  if (b.name !== undefined) data.name = b.name;
  if (b.type !== undefined) data.docType = b.type;
  if (b.docType !== undefined) data.docType = b.docType;
  if (b.category !== undefined) data.category = b.category || null;
  if (b.fileUrl !== undefined) data.fileUrl = toFileUrl(b.fileUrl);
  if (b.size !== undefined) data.sizeLabel = b.size || null;
  if (b.sizeLabel !== undefined) data.sizeLabel = b.sizeLabel || null;
  if (b.expires !== undefined || b.expiresAt !== undefined) {
    const exp = parseDate(b.expiresAt ?? b.expires);
    data.expiresAt = exp;
    data.status = docStatus(exp);
  }
  if (b.status !== undefined && data.status === undefined) data.status = b.status;
  return data;
}

function trainingInput(b: any): any {
  const data: any = {};
  if (b.name !== undefined) data.name = b.name;
  if (b.category !== undefined) data.category = b.category || null;
  if (b.mandatory !== undefined) data.mandatory = Boolean(b.mandatory);
  if (b.assigned !== undefined) data.assignedCount = toCount(b.assigned, 'Assigned');
  if (b.assignedCount !== undefined) data.assignedCount = toCount(b.assignedCount, 'Assigned');
  if (b.completed !== undefined) data.completedCount = toCount(b.completed, 'Completed');
  if (b.completedCount !== undefined) data.completedCount = toCount(b.completedCount, 'Completed');
  if (b.due !== undefined || b.dueDate !== undefined) data.dueDate = parseDate(b.dueDate ?? b.due);
  return data;
}

function certificationInput(b: any): any {
  const data: any = {};
  if (b.employee !== undefined) data.employeeName = b.employee;
  if (b.employeeName !== undefined) data.employeeName = b.employeeName;
  if (b.userId !== undefined) data.userId = b.userId || null;
  if (b.certification !== undefined) data.name = b.certification;
  if (b.name !== undefined) data.name = b.name;
  if (b.issuer !== undefined) data.issuer = b.issuer || null;
  if (b.issued !== undefined || b.issuedAt !== undefined) data.issuedAt = parseDate(b.issuedAt ?? b.issued);
  if (b.expiry !== undefined || b.expiresAt !== undefined) {
    const exp = parseDate(b.expiresAt ?? b.expiry);
    data.expiresAt = exp;
    data.status = expiryStatus(exp);
  }
  return data;
}

function findingInput(b: any): any {
  const data: any = {};
  if (b.title !== undefined) data.title = b.title;
  if (b.category !== undefined) data.category = b.category || null;
  if (b.severity !== undefined) data.severity = oneOf(b.severity, ['Low', 'Medium', 'High', 'Critical'], 'Severity');
  if (b.status !== undefined) data.status = oneOf(b.status, ['Open', 'In Progress', 'Remediated'], 'Status');
  if (b.ownerId !== undefined) data.ownerId = b.ownerId || null;
  if (b.owner !== undefined) data.ownerName = b.owner || null;
  if (b.ownerName !== undefined) data.ownerName = b.ownerName || null;
  if (b.due !== undefined || b.dueDate !== undefined) data.dueDate = parseDate(b.dueDate ?? b.due);
  return data;
}

function reportInput(b: any): any {
  const data: any = {};
  if (b.title !== undefined) data.title = b.title;
  if (b.period !== undefined) data.period = b.period || null;
  if (b.findings !== undefined) data.findingsCount = toCount(b.findings, 'Findings');
  if (b.findingsCount !== undefined) data.findingsCount = toCount(b.findingsCount, 'Findings');
  if (b.status !== undefined) data.status = b.status;
  if (b.fileUrl !== undefined) data.fileUrl = toFileUrl(b.fileUrl);
  if (b.date !== undefined || b.generatedAt !== undefined) {
    const g = parseDate(b.generatedAt ?? b.date);
    if (g) data.generatedAt = g;
  }
  return data;
}

/* ----------------------------------------------------------------------------
 * Entity registry — one config per compliance sub-entity
 * -------------------------------------------------------------------------- */

export type ComplianceEntity =
  | 'policies'
  | 'documents'
  | 'trainings'
  | 'certifications'
  | 'findings'
  | 'reports';

interface EntityCfg {
  model: string;
  transform: (r: any) => any;
  input: (b: any, isCreate: boolean) => any;
  /** Columns that must be non-empty on create — checked before Prisma so a
   *  missing field is a 400 with a readable message, not a 500. */
  required: Array<{ field: string; label: string }>;
  orderBy: any;
}

const REGISTRY: Record<ComplianceEntity, EntityCfg> = {
  policies: {
    model: 'compliancePolicy',
    required: [{ field: 'name', label: 'Policy name' }],
    transform: transformPolicy,
    input: policyInput,
    orderBy: { createdAt: 'desc' },
  },
  documents: {
    model: 'complianceDocument',
    required: [{ field: 'name', label: 'Document name' }],
    transform: transformDocument,
    input: (b) => documentInput(b),
    orderBy: { createdAt: 'desc' },
  },
  trainings: {
    model: 'complianceTraining',
    required: [{ field: 'name', label: 'Training name' }],
    transform: transformTraining,
    input: (b) => trainingInput(b),
    orderBy: { dueDate: 'asc' },
  },
  certifications: {
    model: 'employeeCertification',
    required: [{ field: 'employeeName', label: 'Employee' }, { field: 'name', label: 'Certification name' }],
    transform: transformCertification,
    input: (b) => certificationInput(b),
    orderBy: { expiresAt: 'asc' },
  },
  findings: {
    model: 'auditFinding',
    required: [{ field: 'title', label: 'Finding title' }],
    transform: transformFinding,
    input: (b) => findingInput(b),
    orderBy: { createdAt: 'desc' },
  },
  reports: {
    model: 'complianceReport',
    required: [{ field: 'title', label: 'Report title' }],
    transform: transformReport,
    input: (b) => reportInput(b),
    orderBy: { generatedAt: 'desc' },
  },
};

/* ----------------------------------------------------------------------------
 * Generic, workspace-scoped CRUD
 * -------------------------------------------------------------------------- */

/** A policy's name and version are unique together, including ones in the trash. */
async function saved<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (err) {
    if ((err as { code?: string })?.code === 'P2002') throw new ComplianceValidationError('A policy with this name and version already exists. Use a new version number, or restore it from Trash.');
    throw err;
  }
}

/** Checks that span two fields, on the record as it would be saved. */
function assertConsistent(row: any): void {
  if (row.completedCount != null && row.completedCount > (row.assignedCount ?? 0)) throw new ComplianceValidationError('Completed cannot be more than assigned');
  if (row.issuedAt && row.expiresAt && new Date(row.expiresAt) < new Date(row.issuedAt)) throw new ComplianceValidationError('The expiry date cannot be before the issue date');
}

export class ComplianceService {
  private cfg(entity: ComplianceEntity): EntityCfg {
    const c = REGISTRY[entity];
    if (!c) throw new Error(`Unknown compliance entity: ${entity}`);
    return c;
  }

  async list(entity: ComplianceEntity, workspaceId: string, db: Db): Promise<any[]> {
    const cfg = this.cfg(entity);
    const rows = await (db as any)[cfg.model].findMany({
      where: { workspaceId, deletedAt: null },
      orderBy: cfg.orderBy,
    });
    return this.present(entity, rows, workspaceId, db);
  }

  async getById(entity: ComplianceEntity, workspaceId: string, id: string, db: Db): Promise<any | null> {
    const cfg = this.cfg(entity);
    const row = await (db as any)[cfg.model].findFirst({ where: { id, workspaceId, deletedAt: null } });
    return row ? (await this.present(entity, [row], workspaceId, db))[0] : null;
  }

  /** Rows as the client sees them; certifications also say which employee they belong to, for the edit form. */
  private async present(entity: ComplianceEntity, rows: any[], workspaceId: string, db: Db): Promise<any[]> {
    const shaped = rows.map(this.cfg(entity).transform);
    if (entity !== 'certifications' || shaped.length === 0) return shaped;
    const people = await db.employee.findMany({ where: { workspaceId, deletedAt: null }, select: { id: true, userId: true, firstName: true, lastName: true } });
    return shaped.map((row) => ({
      ...row,
      employeeId: people.find((p: any) => (row.userId ? p.userId === row.userId : `${p.firstName} ${p.lastName}` === row.employeeName))?.id ?? null,
    }));
  }

  /** The employee's name and login for a certification, from the `employeeId` chosen in the form. */
  private async withEmployee(entity: ComplianceEntity, body: any, workspaceId: string, db: Db): Promise<any> {
    if (entity !== 'certifications' || !body.employeeId) return body;
    const employee = await db.employee.findFirst({ where: { id: body.employeeId, workspaceId, deletedAt: null }, select: { userId: true, firstName: true, lastName: true } });
    if (!employee) throw new ComplianceValidationError('Employee not found');
    const { employee: _typed, ...rest } = body;
    return { ...rest, employeeName: `${employee.firstName} ${employee.lastName}`, userId: employee.userId };
  }

  async create(entity: ComplianceEntity, workspaceId: string, body: any, db: Db): Promise<any> {
    const cfg = this.cfg(entity);
    const data = { ...cfg.input(await this.withEmployee(entity, body, workspaceId, db), true), workspaceId };
    assertConsistent(data);
    for (const { field, label } of cfg.required) {
      const v = (data as Record<string, unknown>)[field];
      if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) {
        throw new ComplianceValidationError(`${label} is required`);
      }
    }
    const row = await saved((db as any)[cfg.model].create({ data }));
    return cfg.transform(row);
  }

  async update(entity: ComplianceEntity, workspaceId: string, id: string, body: any, db: Db): Promise<any | null> {
    const cfg = this.cfg(entity);
    const existing = await (db as any)[cfg.model].findFirst({ where: { id, workspaceId } });
    if (!existing) return null;

    const data = cfg.input(await this.withEmployee(entity, body, workspaceId, db), false);
    for (const { field, label } of cfg.required) {
      if (data[field] !== undefined && !String(data[field] ?? '').trim()) throw new ComplianceValidationError(`${label} is required`);
    }
    assertConsistent({ ...existing, ...data });

    // Generic archive/restore semantics from the shared frontend CRUD service.
    if (body.deletedAt !== undefined) data.deletedAt = parseDate(body.deletedAt);
    if (body.archivedAt !== undefined) {
      if (body.archivedAt === null) {
        data.deletedAt = null;
        if (entity === 'policies') data.status = 'ACTIVE';
      } else {
        data.deletedAt = new Date();
        if (entity === 'policies') data.status = 'ARCHIVED';
      }
    }

    const row = await saved((db as any)[cfg.model].update({ where: { id }, data }));
    return cfg.transform(row);
  }

  async remove(entity: ComplianceEntity, workspaceId: string, id: string, db: Db): Promise<boolean> {
    const cfg = this.cfg(entity);
    const existing = await (db as any)[cfg.model].findFirst({ where: { id, workspaceId, deletedAt: null } });
    if (!existing) return false;
    await (db as any)[cfg.model].update({ where: { id }, data: { deletedAt: new Date() } });
    return true;
  }

  async duplicate(entity: ComplianceEntity, workspaceId: string, id: string, db: Db): Promise<any | null> {
    const cfg = this.cfg(entity);
    const existing = await (db as any)[cfg.model].findFirst({ where: { id, workspaceId } });
    if (!existing) return null;
    const { id: _id, createdAt, updatedAt, ...rest } = existing;
    const data: any = { ...rest, workspaceId };
    if ('name' in data && data.name) data.name = `${data.name} (Copy)`;
    if ('title' in data && data.title) data.title = `${data.title} (Copy)`;
    if (entity === 'policies') data.version = `${existing.version || '1.0'}-copy`;
    data.deletedAt = null;
    const row = await saved((db as any)[cfg.model].create({ data }));
    return cfg.transform(row);
  }

  async bulk(entity: ComplianceEntity, workspaceId: string, ids: string[], action: string, db: Db): Promise<number> {
    const cfg = this.cfg(entity);
    if (!ids || ids.length === 0) return 0;
    const where = { id: { in: ids }, workspaceId };
    if (action === 'delete' || action === 'archive') {
      const r = await (db as any)[cfg.model].updateMany({ where, data: { deletedAt: new Date() } });
      return r.count;
    }
    if (action === 'restore') {
      const r = await (db as any)[cfg.model].updateMany({ where, data: { deletedAt: null } });
      return r.count;
    }
    return 0;
  }

  /* ------------------------------------------------------------------ */
  /* Overview / dashboard aggregation                                    */
  /* ------------------------------------------------------------------ */

  async overview(workspaceId: string, db: Db): Promise<any> {
    const [policies, certs, findings, docs, lastReport] = await Promise.all([
      (db as any).compliancePolicy.findMany({ where: { workspaceId, deletedAt: null } }),
      (db as any).employeeCertification.findMany({ where: { workspaceId, deletedAt: null } }),
      (db as any).auditFinding.findMany({ where: { workspaceId, deletedAt: null } }),
      (db as any).complianceDocument.findMany({ where: { workspaceId, deletedAt: null } }),
      (db as any).complianceReport.findFirst({ where: { workspaceId, deletedAt: null, status: 'Final' }, orderBy: { generatedAt: 'desc' } }),
    ]);
    // Only policies in force that people have to sign count towards the score.
    const measured = policies.filter((p: any) => p.status === 'ACTIVE' && p.requireAck);

    // Category breakdown — average acknowledgement per policy category.
    const catMap = new Map<string, { sum: number; n: number }>();
    for (const p of measured) {
      const key = (p.category ?? 'other').toLowerCase();
      const cur = catMap.get(key) ?? { sum: 0, n: 0 };
      cur.sum += toNum(p.acknowledgedPercent);
      cur.n += 1;
      catMap.set(key, cur);
    }
    const CAT_LABEL: Record<string, string> = {
      hr: 'HR Policies', security: 'Security', privacy: 'Privacy / GDPR',
      finance: 'Finance', safety: 'Safety', it: 'IT Acceptable Use', legal: 'Legal',
    };
    const categoryBreakdown = Array.from(catMap.entries()).map(([key, v]) => ({
      key,
      name: CAT_LABEL[key] ?? key.charAt(0).toUpperCase() + key.slice(1),
      score: Math.round(v.sum / Math.max(v.n, 1)),
    }));

    // Average of the category scores; null until there is something to measure.
    const score = categoryBreakdown.length
      ? Math.round(categoryBreakdown.reduce((s, c) => s + c.score, 0) / categoryBreakdown.length)
      : null;

    // Expiring items: certs + docs (soon), overdue/critical findings, expiring policies-ish.
    const now = new Date();
    const days = (d: any) => Math.ceil((new Date(d).getTime() - now.getTime()) / 86_400_000);
    const expiring: any[] = [];
    for (const c of certs) {
      if (!c.expiresAt) continue;
      const d = days(c.expiresAt);
      if (d <= 60) expiring.push({ id: `cert-${c.id}`, name: `${c.employeeName} — ${c.name}`, type: 'Certification', days: d, severity: d < 0 ? 'destructive' : 'warning' });
    }
    for (const doc of docs) {
      if (!doc.expiresAt) continue;
      const d = days(doc.expiresAt);
      if (d <= 60) expiring.push({ id: `doc-${doc.id}`, name: doc.name, type: 'Document', days: d, severity: d < 0 ? 'destructive' : 'warning' });
    }
    for (const f of findings) {
      if (f.status === 'Remediated' || !f.dueDate) continue;
      const d = days(f.dueDate);
      if (d <= 30) expiring.push({ id: `find-${f.id}`, name: f.title, type: 'Audit', days: d, severity: d < 0 || f.severity === 'Critical' ? 'destructive' : 'warning' });
    }
    expiring.sort((a, b) => a.days - b.days);

    const openCritical = findings.filter((f: any) => f.status !== 'Remediated' && (f.severity === 'Critical' || f.severity === 'High')).length;
    const overdue = findings.filter((f: any) => f.status !== 'Remediated' && f.dueDate && days(f.dueDate) < 0).length;

    const activePolicies = policies.filter((p: any) => p.status === 'ACTIVE').length;
    const avgAck = measured.length
      ? Math.round(measured.reduce((s: number, p: any) => s + toNum(p.acknowledgedPercent), 0) / measured.length)
      : 0;

    return {
      score,
      scoreLabel: score === null ? 'No policies to measure yet' : score >= 85 ? 'Healthy' : score >= 70 ? 'Fair' : 'At risk',
      lastReport: dateOnly(lastReport?.generatedAt),
      categoryBreakdown,
      expiringItems: expiring.slice(0, 9),
      stats: {
        policies: policies.length,
        acknowledged: avgAck,
        active: activePolicies,
        overdue,
        openCritical,
      },
    };
  }

  /** Log a new audit finding (used by the header "Audit" action). */
  async createFinding(workspaceId: string, body: any, db: Db): Promise<any> {
    return this.create('findings', workspaceId, body, db);
  }
}

export const complianceService = new ComplianceService();
