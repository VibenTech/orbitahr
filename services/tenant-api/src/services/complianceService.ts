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

function parseDate(v: any): Date | null {
  if (v === undefined || v === null || v === '') return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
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
    status: r.status ?? 'Active',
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
    status: r.status ?? 'Valid',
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
  if (b.acknowledged !== undefined) data.acknowledgedPercent = toNum(b.acknowledged);
  if (b.acknowledgedPercent !== undefined) data.acknowledgedPercent = toNum(b.acknowledgedPercent);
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
  if (b.fileUrl !== undefined) data.fileUrl = b.fileUrl || null;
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
  if (b.assigned !== undefined) data.assignedCount = toNum(b.assigned);
  if (b.assignedCount !== undefined) data.assignedCount = toNum(b.assignedCount);
  if (b.completed !== undefined) data.completedCount = toNum(b.completed);
  if (b.completedCount !== undefined) data.completedCount = toNum(b.completedCount);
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
  if (b.status !== undefined && data.status === undefined) data.status = b.status;
  return data;
}

function findingInput(b: any): any {
  const data: any = {};
  if (b.title !== undefined) data.title = b.title;
  if (b.category !== undefined) data.category = b.category || null;
  if (b.severity !== undefined) data.severity = b.severity;
  if (b.status !== undefined) data.status = b.status;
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
  if (b.findings !== undefined) data.findingsCount = toNum(b.findings);
  if (b.findingsCount !== undefined) data.findingsCount = toNum(b.findingsCount);
  if (b.status !== undefined) data.status = b.status;
  if (b.fileUrl !== undefined) data.fileUrl = b.fileUrl || null;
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

/** A client-correctable input problem — routes answer it with 400, not 500. */
export class ComplianceValidationError extends Error {
  readonly statusCode = 400;
}

interface EntityCfg {
  model: string;
  transform: (r: any) => any;
  input: (b: any, isCreate: boolean) => any;
  /** Columns that must be non-empty on create — checked before Prisma so a
   *  missing field is a 400 with a readable message, not a 500. */
  required: Array<{ field: string; label: string }>;
  orderBy: any;
  seed: (workspaceId: string) => any[];
}

const daysFromNow = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
};

const REGISTRY: Record<ComplianceEntity, EntityCfg> = {
  policies: {
    model: 'compliancePolicy',
    required: [{ field: 'name', label: 'Policy name' }],
    transform: transformPolicy,
    input: policyInput,
    orderBy: { createdAt: 'desc' },
    seed: (workspaceId) => [
      { workspaceId, name: 'Remote Work Policy', category: 'hr', version: '2.1', effectiveDate: daysFromNow(-120), status: 'ACTIVE', acknowledgedPercent: 96, requireAck: true, frequency: 'annual', description: 'Standards for remote and hybrid work arrangements.', requirements: 'Signed acknowledgement from all remote-eligible staff.', lastCheckedAt: daysFromNow(-30) },
      { workspaceId, name: 'Information Security Policy', category: 'security', version: '3.0', effectiveDate: daysFromNow(-200), status: 'ACTIVE', acknowledgedPercent: 88, requireAck: true, frequency: 'quarterly', description: 'Baseline security controls and acceptable configurations.', requirements: 'MFA enforced, quarterly access review completed.', lastCheckedAt: daysFromNow(-14) },
      { workspaceId, name: 'GDPR Data Protection', category: 'privacy', version: '1.4', effectiveDate: daysFromNow(-90), status: 'ACTIVE', acknowledgedPercent: 79, requireAck: true, frequency: 'annual', description: 'Handling of personal data under GDPR.', requirements: 'Records of processing kept; DPAs signed with subprocessors.', lastCheckedAt: daysFromNow(-45) },
      { workspaceId, name: 'Expense & Reimbursement Policy', category: 'finance', version: '2.0', effectiveDate: daysFromNow(-150), status: 'ACTIVE', acknowledgedPercent: 92, requireAck: false, frequency: 'annual', description: 'Rules for business expenses and reimbursements.', requirements: 'Receipts retained for all claims over $25.', lastCheckedAt: daysFromNow(-60) },
      { workspaceId, name: 'Workplace Health & Safety', category: 'safety', version: '1.2', effectiveDate: daysFromNow(-300), status: 'ACTIVE', acknowledgedPercent: 84, requireAck: true, frequency: 'semiannual', description: 'Health and safety obligations for all sites.', requirements: 'Fire drills logged; incident register maintained.', lastCheckedAt: daysFromNow(-20) },
      { workspaceId, name: 'IT Acceptable Use Policy', category: 'it', version: '2.3', effectiveDate: daysFromNow(-60), status: 'ACTIVE', acknowledgedPercent: 94, requireAck: true, frequency: 'annual', description: 'Acceptable use of company systems and devices.', requirements: 'Signed on onboarding and annually thereafter.', lastCheckedAt: daysFromNow(-10) },
      { workspaceId, name: 'Code of Conduct', category: 'hr', version: '1.0', effectiveDate: daysFromNow(-30), status: 'DRAFT', acknowledgedPercent: 0, requireAck: true, frequency: 'annual', description: 'Expected standards of professional behaviour.', requirements: 'Awaiting legal review before publication.', lastCheckedAt: null },
    ],
  },
  documents: {
    model: 'complianceDocument',
    required: [{ field: 'name', label: 'Document name' }],
    transform: transformDocument,
    input: (b) => documentInput(b),
    orderBy: { createdAt: 'desc' },
    seed: (workspaceId) => [
      { workspaceId, name: 'ISO 27001 Certificate', docType: 'PDF', category: 'security', sizeLabel: '412 KB', expiresAt: daysFromNow(180), status: 'Active' },
      { workspaceId, name: 'SOC 2 Type II Report', docType: 'PDF', category: 'security', sizeLabel: '2.4 MB', expiresAt: daysFromNow(40), status: 'Active' },
      { workspaceId, name: 'DPA — Vendor X', docType: 'DOCX', category: 'privacy', sizeLabel: '182 KB', expiresAt: daysFromNow(30), status: 'Expiring' },
      { workspaceId, name: 'BAA — Cloud Provider', docType: 'PDF', category: 'privacy', sizeLabel: '320 KB', expiresAt: daysFromNow(120), status: 'Active' },
      { workspaceId, name: 'Insurance Certificate', docType: 'PDF', category: 'finance', sizeLabel: '1.1 MB', expiresAt: daysFromNow(-20), status: 'Expired' },
      { workspaceId, name: 'Penetration Test Report', docType: 'PDF', category: 'security', sizeLabel: '3.8 MB', expiresAt: daysFromNow(90), status: 'Active' },
      { workspaceId, name: 'Business Continuity Plan', docType: 'DOCX', category: 'safety', sizeLabel: '640 KB', expiresAt: null, status: 'Active' },
      { workspaceId, name: 'Incident Response Plan', docType: 'PDF', category: 'security', sizeLabel: '528 KB', expiresAt: null, status: 'Active' },
    ],
  },
  trainings: {
    model: 'complianceTraining',
    required: [{ field: 'name', label: 'Training name' }],
    transform: transformTraining,
    input: (b) => trainingInput(b),
    orderBy: { dueDate: 'asc' },
    seed: (workspaceId) => [
      { workspaceId, name: 'Anti-Harassment', category: 'HR', mandatory: true, assignedCount: 248, completedCount: 232, dueDate: daysFromNow(20) },
      { workspaceId, name: 'Security Awareness', category: 'Security', mandatory: true, assignedCount: 248, completedCount: 211, dueDate: daysFromNow(35) },
      { workspaceId, name: 'GDPR Fundamentals', category: 'Privacy', mandatory: true, assignedCount: 124, completedCount: 98, dueDate: daysFromNow(50) },
      { workspaceId, name: 'First Aid & CPR', category: 'Safety', mandatory: false, assignedCount: 32, completedCount: 28, dueDate: daysFromNow(63) },
      { workspaceId, name: 'Phishing Defense', category: 'Security', mandatory: true, assignedCount: 248, completedCount: 207, dueDate: daysFromNow(40) },
      { workspaceId, name: 'Code of Conduct', category: 'HR', mandatory: true, assignedCount: 248, completedCount: 244, dueDate: daysFromNow(8) },
      { workspaceId, name: 'Data Handling', category: 'Privacy', mandatory: true, assignedCount: 124, completedCount: 76, dueDate: daysFromNow(52) },
      { workspaceId, name: 'Fire Safety', category: 'Safety', mandatory: false, assignedCount: 48, completedCount: 41, dueDate: daysFromNow(90) },
    ],
  },
  certifications: {
    model: 'employeeCertification',
    required: [{ field: 'employeeName', label: 'Employee' }, { field: 'name', label: 'Certification name' }],
    transform: transformCertification,
    input: (b) => certificationInput(b),
    orderBy: { expiresAt: 'asc' },
    seed: (workspaceId) => [
      { workspaceId, employeeName: 'Sarah Chen', name: 'AWS Solutions Architect', issuer: 'Amazon', issuedAt: daysFromNow(-500), expiresAt: daysFromNow(220), status: 'Valid' },
      { workspaceId, employeeName: 'Diego Torres', name: 'Certified Kubernetes Admin', issuer: 'CNCF', issuedAt: daysFromNow(-700), expiresAt: daysFromNow(22), status: 'Expiring' },
      { workspaceId, employeeName: 'Priya Patel', name: 'SHRM-CP', issuer: 'SHRM', issuedAt: daysFromNow(-1000), expiresAt: daysFromNow(30), status: 'Expiring' },
      { workspaceId, employeeName: 'Marcus Reid', name: 'PMP', issuer: 'PMI', issuedAt: daysFromNow(-1200), expiresAt: daysFromNow(-3), status: 'Expired' },
      { workspaceId, employeeName: 'Aisha Khan', name: 'Certified Scrum Master', issuer: 'Scrum Alliance', issuedAt: daysFromNow(-400), expiresAt: daysFromNow(300), status: 'Valid' },
      { workspaceId, employeeName: 'Felipe Costa', name: 'CPA', issuer: 'AICPA', issuedAt: daysFromNow(-200), expiresAt: daysFromNow(500), status: 'Valid' },
      { workspaceId, employeeName: 'Hana Yamamoto', name: 'Adobe Certified Expert', issuer: 'Adobe', issuedAt: daysFromNow(-900), expiresAt: daysFromNow(48), status: 'Expiring' },
      { workspaceId, employeeName: 'Tom Walsh', name: 'HubSpot Sales', issuer: 'HubSpot', issuedAt: daysFromNow(-150), expiresAt: daysFromNow(560), status: 'Valid' },
      { workspaceId, employeeName: 'Omar Haddad', name: 'OSHA 30', issuer: 'OSHA', issuedAt: daysFromNow(-350), expiresAt: daysFromNow(1500), status: 'Valid' },
    ],
  },
  findings: {
    model: 'auditFinding',
    required: [{ field: 'title', label: 'Finding title' }],
    transform: transformFinding,
    input: (b) => findingInput(b),
    orderBy: { createdAt: 'desc' },
    seed: (workspaceId) => [
      { workspaceId, title: 'Quarterly access review overdue', category: 'Access Control', severity: 'High', status: 'Open', ownerName: 'Diego Torres', dueDate: daysFromNow(10) },
      { workspaceId, title: '3 PII access logs missing retention tag', category: 'Data Privacy', severity: 'Medium', status: 'In Progress', ownerName: 'Felipe Costa', dueDate: daysFromNow(20) },
      { workspaceId, title: 'MFA not enforced for 4 admin accounts', category: 'Authentication', severity: 'Critical', status: 'Open', ownerName: 'Diego Torres', dueDate: daysFromNow(4) },
      { workspaceId, title: 'Vendor BAA missing for new subprocessor', category: 'Vendor Mgmt', severity: 'High', status: 'In Progress', ownerName: 'Noah Bennett', dueDate: daysFromNow(13) },
      { workspaceId, title: 'Security training completion < 85%', category: 'Training', severity: 'Medium', status: 'Open', ownerName: 'Noah Bennett', dueDate: daysFromNow(35) },
      { workspaceId, title: 'Unencrypted backup snapshot found', category: 'Data Security', severity: 'Critical', status: 'Remediated', ownerName: 'Diego Torres', dueDate: daysFromNow(-5) },
      { workspaceId, title: 'Outdated retention policy docs', category: 'Records', severity: 'Low', status: 'Remediated', ownerName: 'Felipe Costa', dueDate: daysFromNow(-8) },
    ],
  },
  reports: {
    model: 'complianceReport',
    required: [{ field: 'title', label: 'Report title' }],
    transform: transformReport,
    input: (b) => reportInput(b),
    orderBy: { generatedAt: 'desc' },
    seed: (workspaceId) => [
      { workspaceId, title: 'Q1 Compliance Snapshot', period: 'Jan – Mar 2025', findingsCount: 12, status: 'Final', generatedAt: daysFromNow(-95) },
      { workspaceId, title: 'GDPR Readiness Audit', period: 'Q1 2025', findingsCount: 7, status: 'Final', generatedAt: daysFromNow(-110) },
      { workspaceId, title: 'Security Posture Review', period: 'Mar 2025', findingsCount: 5, status: 'Final', generatedAt: daysFromNow(-120) },
      { workspaceId, title: 'Annual Harassment Training', period: 'FY 2024', findingsCount: 0, status: 'Final', generatedAt: daysFromNow(-135) },
      { workspaceId, title: 'Vendor Risk Assessment', period: 'Q1 2025', findingsCount: 9, status: 'Draft', generatedAt: daysFromNow(-100) },
      { workspaceId, title: 'Data Retention Review', period: 'Q1 2025', findingsCount: 4, status: 'Final', generatedAt: daysFromNow(-98) },
    ],
  },
};

/* ----------------------------------------------------------------------------
 * Generic, workspace-scoped CRUD
 * -------------------------------------------------------------------------- */

export class ComplianceService {
  private cfg(entity: ComplianceEntity): EntityCfg {
    const c = REGISTRY[entity];
    if (!c) throw new Error(`Unknown compliance entity: ${entity}`);
    return c;
  }

  /** Seed demo rows the first time a workspace opens an empty tab. */
  private async ensureSeeded(entity: ComplianceEntity, workspaceId: string, db: Db): Promise<void> {
    const cfg = this.cfg(entity);
    const count = await (db as any)[cfg.model].count({ where: { workspaceId } });
    if (count > 0) return;
    const rows = cfg.seed(workspaceId);
    if (rows.length === 0) return;
    await (db as any)[cfg.model].createMany({ data: rows });
  }

  async list(entity: ComplianceEntity, workspaceId: string, db: Db): Promise<any[]> {
    const cfg = this.cfg(entity);
    await this.ensureSeeded(entity, workspaceId, db);
    const rows = await (db as any)[cfg.model].findMany({
      where: { workspaceId, deletedAt: null },
      orderBy: cfg.orderBy,
    });
    return rows.map(cfg.transform);
  }

  async getById(entity: ComplianceEntity, workspaceId: string, id: string, db: Db): Promise<any | null> {
    const cfg = this.cfg(entity);
    const row = await (db as any)[cfg.model].findFirst({ where: { id, workspaceId, deletedAt: null } });
    return row ? cfg.transform(row) : null;
  }

  async create(entity: ComplianceEntity, workspaceId: string, body: any, db: Db): Promise<any> {
    const cfg = this.cfg(entity);
    const data = { ...cfg.input(body, true), workspaceId };
    for (const { field, label } of cfg.required) {
      const v = (data as Record<string, unknown>)[field];
      if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) {
        throw new ComplianceValidationError(`${label} is required`);
      }
    }
    const row = await (db as any)[cfg.model].create({ data });
    return cfg.transform(row);
  }

  async update(entity: ComplianceEntity, workspaceId: string, id: string, body: any, db: Db): Promise<any | null> {
    const cfg = this.cfg(entity);
    const existing = await (db as any)[cfg.model].findFirst({ where: { id, workspaceId } });
    if (!existing) return null;

    const data = cfg.input(body, false);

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

    const row = await (db as any)[cfg.model].update({ where: { id }, data });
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
    const row = await (db as any)[cfg.model].create({ data });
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
    // Make sure every tab has data so the overview is meaningful on first load.
    await Promise.all(
      (Object.keys(REGISTRY) as ComplianceEntity[]).map((e) => this.ensureSeeded(e, workspaceId, db)),
    );

    const [policies, certs, findings, docs] = await Promise.all([
      (db as any).compliancePolicy.findMany({ where: { workspaceId, deletedAt: null } }),
      (db as any).employeeCertification.findMany({ where: { workspaceId, deletedAt: null } }),
      (db as any).auditFinding.findMany({ where: { workspaceId, deletedAt: null } }),
      (db as any).complianceDocument.findMany({ where: { workspaceId, deletedAt: null } }),
    ]);

    // Category breakdown — average acknowledgement per policy category.
    const catMap = new Map<string, { sum: number; n: number }>();
    for (const p of policies) {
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

    // Weighted compliance score = avg of category scores (fallback 0).
    const score = categoryBreakdown.length
      ? Math.round(categoryBreakdown.reduce((s, c) => s + c.score, 0) / categoryBreakdown.length)
      : 0;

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
    const avgAck = policies.length
      ? Math.round(policies.reduce((s: number, p: any) => s + toNum(p.acknowledgedPercent), 0) / policies.length)
      : 0;

    return {
      score,
      scoreLabel: score >= 85 ? 'Healthy' : score >= 70 ? 'Fair' : 'At risk',
      lastAudit: daysFromNow(-120).toISOString().slice(0, 10),
      nextAudit: daysFromNow(60).toISOString().slice(0, 10),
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
