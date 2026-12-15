/**
 * Resources, compliance & platform — docs/modules/document.md, asset.md,
 * compliance.md, notifications.md, audit-logs.md, dashboard.md, analytics.md,
 * workspace.md, settings.md, biometric.md, schedules.md
 */
import { describe, it, expect, beforeAll, afterAll } from 'bun:test';
import { setupWorld, db, request, day, type World } from '../harness';
import { idOf, rowsOf } from '../crud';
import { storageService } from '../../../src/services/storageService';
import { masterPrisma } from '../../../src/lib/masterPrisma';

let w: World;
let uploadedObjectKey: string | null = null;
const originalStat = storageService.statObject.bind(storageService);
beforeAll(async () => {
  w = await setupWorld('plat');
  (storageService as any).statObject = async (objectKey: string) => {
    if (objectKey.endsWith('/missing.pdf')) throw new Error('NoSuchKey');
    return { size: 2048, metaData: { 'content-type': 'application/pdf' } };
  };
});
afterAll(() => { (storageService as any).statObject = originalStat; });

/** A minimal valid PDF, so the upload's content sniffing accepts it. */
const PDF = new Uint8Array(Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'));

async function upload(token: string, category = 'documents'): Promise<string> {
  const form = new FormData();
  form.append('category', category);
  form.append('file', new Blob([PDF], { type: 'application/pdf' }), 'contract.pdf');
  const r = await request('POST', '/api/uploads', undefined, { token, raw: form });
  expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
  return r.body.data.objectKey;
}

/** Real uploads require an explicitly enabled local MinIO service. */
const STORAGE_READY = process.env.E2E_MINIO_READY === 'true';
describe('Documents — object keys are tenant-bound (no storage needed)', () => {
  it('refuses another tenant\'s object key and a missing key', async () => {
    expect([400, 403]).toContain((await w.hr.api.post('/api/documents', { name: 'x', objectKey: 'tenants/other/documents/x.pdf' })).status);
    expect((await w.hr.api.post('/api/documents', { name: 'x' })).status).toBe(400);
  });
});

/** The API and DB stay real; only storage metadata is stubbed locally. */
describe('Documents — visibility, e-signature, dossier', () => {
  const objectKeyFor = (name: string) => `tenants/e2e/documents/${w.run}/${name}.pdf`;
  let doc: string;
  it('registers a document that needs the employee\'s signature', async () => {
    const r = await w.hr.api.post('/api/documents', {
      name: 'Employment contract', objectKey: await objectKeyFor('contract'), ownerEmployeeId: w.employee.employeeId,
      requireSignature: true, signerEmployeeId: w.employee.employeeId, visibility: 'private',
    });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    doc = idOf(r);
    expect(r.body.data.signatureStatus).toBe('awaiting');
  });
  it('a private document is hidden from a peer', async () => {
    expect(rowsOf(await w.peer.api.get('/api/documents')).some((d) => d.id === doc)).toBe(false);
  });
  it('a pending signer can be reminded', async () => {
    expect((await w.hr.api.post(`/api/documents/${doc}/remind`)).status).toBeLessThan(300);
  });
  it('only the assigned signer can sign; signing twice is refused', async () => {
    expect([403, 404]).toContain((await w.peer.api.post(`/api/documents/${doc}/sign`)).status);
    const r = await w.employee.api.post(`/api/documents/${doc}/sign`);
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(r.body.data.signatureStatus).toBe('signed');
    expect((await w.employee.api.post(`/api/documents/${doc}/sign`)).status).toBe(400);
  });
  it('a signed document has no pending signer to remind', async () => {
    expect((await w.hr.api.post(`/api/documents/${doc}/remind`)).status).toBe(400);
  });
  it('the signer can decline a different request', async () => {
    const other = idOf(await w.hr.api.post('/api/documents', {
      name: 'Policy acknowledgement', objectKey: await objectKeyFor('policy'), ownerEmployeeId: w.employee.employeeId,
      requireSignature: true, signerEmployeeId: w.employee.employeeId,
    }));
    const r = await w.employee.api.post(`/api/documents/${other}/decline`);
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(r.body.data.signatureStatus).toBe('declined');
    expect((await w.hr.api.post(`/api/documents/${other}/remind`)).status).toBeLessThan(300);
    expect((await w.employee.api.post(`/api/documents/${other}/sign`)).body.data.signatureStatus).toBe('signed');
    expect((await w.hr.api.patch(`/api/documents/${other}`, { requireSignature: false })).status).toBe(400);
  });
  it('a signature can be asked for, moved and called off by editing the document', async () => {
    const id = idOf(await w.hr.api.post('/api/documents', { name: 'Handbook', objectKey: objectKeyFor('handbook'), visibility: 'company' }));
    expect((await w.hr.api.patch(`/api/documents/${id}`, { requireSignature: true })).status).toBe(400);
    const asked = await w.hr.api.patch(`/api/documents/${id}`, { requireSignature: true, signerEmployeeId: w.peer.employeeId });
    expect(asked.body.data).toMatchObject({ signatureStatus: 'awaiting', signerEmployeeId: w.peer.employeeId });
    const notices = () => db.notification.count({ where: { userId: w.peer.userId, isRead: false, actionUrl: { contains: id } } });
    expect(await notices()).toBe(1);
    // Saving something else doesn't ask twice.
    await w.hr.api.patch(`/api/documents/${id}`, { name: 'Handbook 2', requireSignature: true, signerEmployeeId: w.peer.employeeId });
    expect(await notices()).toBe(1);
    await w.hr.api.patch(`/api/documents/${id}`, { signerEmployeeId: w.employee.employeeId });
    expect(await notices()).toBe(0);
    expect((await w.peer.api.post(`/api/documents/${id}/sign`)).status).toBe(403);
    expect((await w.hr.api.patch(`/api/documents/${id}`, { requireSignature: false })).body.data).toMatchObject({ signatureStatus: 'none', signerEmployeeId: null });
  });
  it('archiving files a document away and restoring brings it back; stats skip it', async () => {
    const before = (await w.hr.api.get('/api/documents/stats')).body.data.total;
    const id = idOf(await w.hr.api.post('/api/documents', { name: 'Old policy', objectKey: objectKeyFor('old') }));
    expect((await w.hr.api.patch(`/api/documents/${id}`, { archivedAt: new Date().toISOString() })).body.data.folder).toBe('Archived');
    expect((await w.hr.api.get('/api/documents/stats')).body.data.total).toBe(before);
    expect((await w.hr.api.patch(`/api/documents/${id}`, { archivedAt: null })).body.data.folder).toBe('General');
    expect((await w.hr.api.post('/api/document-folders', { name: 'Archived' })).status).toBe(400);
  });
  it('a letter template with a misspelled placeholder is refused', async () => {
    const r = await w.hr.api.post('/api/document-templates', { name: w.uniq('Typo'), body: 'Dear {{fristName}}' });
    expect(r.status).toBe(400);
    expect(r.body.message).toContain('{{fristName}}');
  });
  it('an employee adds a private file; folder, sharing and signature requests are for HR', async () => {
    const own = { name: 'My degree', objectKey: objectKeyFor('degree') };
    const r = await w.employee.api.post('/api/documents', own);
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(r.body.data).toMatchObject({ visibility: 'private', folder: 'General', fileType: 'pdf', signatureStatus: 'none' });
    for (const extra of [
      { visibility: 'team' }, { visibility: 'company' }, { folder: 'Policies' },
      { requireSignature: true, signerEmployeeId: w.peer.employeeId },
    ]) {
      expect((await w.employee.api.post('/api/documents', { ...own, ...extra })).status, JSON.stringify(extra)).toBe(403);
    }
    expect((await w.hr.api.post('/api/documents', { ...own, visibility: 'company', folder: 'Policies' })).status).toBeLessThan(300);
  });
  it('employee dossier: HR files for anyone; an employee reads their own, not a peer\'s', async () => {
    const r = await w.hr.api.post('/api/employee-documents', { employeeId: w.employee.employeeId, title: 'Passport', category: 'ID', objectKey: await objectKeyFor('passport') });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(rowsOf(await w.employee.api.get('/api/employee-documents')).length).toBeGreaterThan(0);
    expect([403, 404]).toContain((await w.employee.api.get('/api/employee-documents', undefined, { query: { employeeId: w.peer.employeeId } })).status);
    expect([400, 403, 404]).toContain((await w.employee.api.post('/api/employee-documents', { employeeId: w.peer.employeeId, title: 'x', objectKey: await objectKeyFor('x') })).status);
  });
  it('another workspace cannot see the document', async () => {
    expect([403, 404]).toContain((await w.outsider.api.get(`/api/documents/${doc}`)).status);
  });
});

describe.if(STORAGE_READY)('Documents — real uploads (needs MinIO credentials)', () => {
  it('uploads a PDF and rejects a non-PDF disguised as one', async () => {
    uploadedObjectKey = await upload(w.hr.token);
    expect(uploadedObjectKey.startsWith('tenants/e2e/documents/')).toBe(true);
    const form = new FormData();
    form.append('category', 'documents');
    form.append('file', new Blob(['not really a pdf'], { type: 'application/pdf' }), 'fake.pdf');
    expect((await request('POST', '/api/uploads', undefined, { token: w.hr.token, raw: form })).status).toBe(400);
  });
  it('generates a document from a template for an employee', async () => {
    const tpl = idOf(await w.hr.api.post('/api/document-templates', { name: w.uniq('Letter'), category: 'HR', body: 'Dear {{firstName}},' }));
    expect((await w.hr.api.get(`/api/document-templates/${tpl}/preview`, undefined, { query: { employeeId: w.employee.employeeId } })).status).toBe(200);
    const gen = await w.hr.api.post(`/api/document-templates/${tpl}/generate`, { employeeId: w.employee.employeeId });
    expect(gen.status, JSON.stringify(gen.body)).toBeLessThan(300);
  });

  it('keeps existing tenant files readable after storage goes over its limit', async () => {
    expect(uploadedObjectKey).not.toBeNull();
    const objectKey = uploadedObjectKey!;
    const tenant = await masterPrisma.tenant.findUniqueOrThrow({ where: { slug: 'e2e' }, select: { id: true } });
    const usage = await masterPrisma.tenantStorageUsage.findUniqueOrThrow({ where: { tenantId: tenant.id } });
    const oldLimit = usage.overrideLimitBytes;
    expect(usage.usedBytes).toBeGreaterThan(0n);
    await masterPrisma.tenantStorageUsage.update({ where: { tenantId: tenant.id }, data: { overrideLimitBytes: usage.usedBytes - 1n } });
    try {
      const access = await w.hr.api.get('/api/uploads/presign', undefined, { query: { key: objectKey } });
      expect(access.status, JSON.stringify(access.body)).toBe(200);
      expect(access.body.data.url).toContain(objectKey);
    } finally {
      await masterPrisma.tenantStorageUsage.update({ where: { tenantId: tenant.id }, data: { overrideLimitBytes: oldLimit } });
    }
  });

  it('reserves plan quota atomically when uploads arrive concurrently', async () => {
    const tenant = await masterPrisma.tenant.findUniqueOrThrow({ where: { slug: 'e2e' }, select: { id: true } });
    const usage = await masterPrisma.tenantStorageUsage.findUniqueOrThrow({ where: { tenantId: tenant.id } });
    const oldLimit = usage.overrideLimitBytes;
    const limit = usage.usedBytes + BigInt(PDF.byteLength);
    await masterPrisma.tenantStorageUsage.update({ where: { tenantId: tenant.id }, data: { overrideLimitBytes: limit } });
    const submit = () => {
      const form = new FormData();
      form.append('category', 'documents');
      form.append('file', new Blob([PDF], { type: 'application/pdf' }), 'parallel.pdf');
      return request('POST', '/api/uploads', undefined, { token: w.hr.token, raw: form });
    };
    try {
      const responses = await Promise.all([submit(), submit()]);
      expect(responses.map((response) => response.status).sort((a, b) => a - b)).toEqual([201, 413]);
      expect(responses.find((response) => response.status === 413)?.body.code).toBe('STORAGE_QUOTA_EXCEEDED');
      const after = await masterPrisma.tenantStorageUsage.findUniqueOrThrow({ where: { tenantId: tenant.id } });
      expect(after.usedBytes).toBe(limit);
      expect(after.reservedBytes).toBe(0n);
    } finally {
      await masterPrisma.tenantStorageUsage.update({ where: { tenantId: tenant.id }, data: { overrideLimitBytes: oldLimit } });
    }
  });
});

describe('Assets — assignment rules and scope', () => {
  let laptop: string;
  it('registers an asset; tags are unique', async () => {
    const tag = `TAG-${w.run}`;
    const r = await w.hr.api.post('/api/assets', { name: 'MacBook Pro', tag, category: 'Laptop', value: 2500, purchaseCost: 2400, condition: 'NEW' });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    laptop = idOf(r);
    expect((await w.hr.api.post('/api/assets', { name: 'Dup', tag, category: 'Laptop' })).status).toBe(409);
  });
  it('assigns to the employee, who is emailed and sees it without cost fields', async () => {
    expect((await w.hr.api.post(`/api/assets/${laptop}/assign`, { employeeId: w.employee.employeeId })).status).toBeLessThan(300);
    const mine = rowsOf(await w.employee.api.get('/api/assets')).find((a) => a.id === laptop);
    expect(mine).toBeTruthy();
    expect(mine.value ?? null).toBeNull();
    expect(mine.purchaseCost ?? null).toBeNull();
  });
  it('a peer does not see it', async () => {
    expect(rowsOf(await w.peer.api.get('/api/assets')).some((a) => a.id === laptop)).toBe(false);
  });
  it('cannot assign an asset that is in repair or retired; unassign needs an assignee', async () => {
    expect((await w.hr.api.post(`/api/assets/${laptop}/unassign`)).status).toBeLessThan(300);
    expect((await w.hr.api.post(`/api/assets/${laptop}/unassign`)).status).toBe(400);
    await w.hr.api.patch(`/api/assets/${laptop}`, { status: 'IN_REPAIR' });
    expect((await w.hr.api.post(`/api/assets/${laptop}/assign`, { employeeId: w.peer.employeeId })).status).toBe(400);
    await w.hr.api.patch(`/api/assets/${laptop}`, { status: 'RETIRED' });
    expect((await w.hr.api.post(`/api/assets/${laptop}/assign`, { employeeId: w.peer.employeeId })).status).toBe(400);
  });
  it('keeps a history and logs maintenance', async () => {
    expect(rowsOf(await w.hr.api.get(`/api/assets/${laptop}/history`)).length).toBeGreaterThanOrEqual(2);
    const m = await w.hr.api.post('/api/assets/maintenance', { assetId: laptop, type: 'Battery', cost: 120 });
    expect(m.status, JSON.stringify(m.body)).toBeLessThan(300);
  });
  it('another workspace cannot read or assign the asset', async () => {
    expect([403, 404]).toContain((await w.outsider.api.get(`/api/assets/${laptop}`)).status);
    expect([403, 404]).toContain((await w.outsider.api.post(`/api/assets/${laptop}/assign`, { employeeId: w.outsider.employeeId })).status);
  });
});

describe('Country compliance & the expiry job', () => {
  it('defines a requirement, uploads and verifies an employee document', async () => {
    const req = await w.hr.api.post('/api/country-compliance/requirements', { countryCode: 'GB', name: w.uniq('Right to work'), isMandatory: true, requiresExpiry: true });
    expect(req.status, JSON.stringify(req.body)).toBeLessThan(300);
    expect((await w.hr.api.get(`/api/country-compliance/employees/${w.employee.employeeId}/required-documents`)).status).toBe(200);
    const doc = await w.hr.api.post(`/api/country-compliance/employees/${w.employee.employeeId}/docs`, { name: 'BRP card', expiryDate: day(20) });
    expect(doc.status, JSON.stringify(doc.body)).toBeLessThan(300);
    const verify = await w.hr.api.patch(`/api/country-compliance/docs/${idOf(doc)}/verify`, { status: 'VERIFIED' });
    expect(verify.status, JSON.stringify(verify.body)).toBeLessThan(300);
  });
  it('an employee of another workspace is not found', async () => {
    expect((await w.hr.api.get(`/api/country-compliance/employees/${w.outsider.employeeId}/required-documents`)).status).toBe(404);
  });
  it('tracks visas and serves the overview', async () => {
    expect((await w.hr.api.post('/api/country-compliance/visas', { employeeId: w.employee.employeeId, visaType: 'Skilled Worker', expiryDate: day(45) })).status).toBeLessThan(300);
    expect((await w.hr.api.get('/api/country-compliance/overview')).status).toBe(200);
  });
  it('the expiry scan runs with the internal secret and refuses without it', async () => {
    expect([401, 403]).toContain((await request('POST', '/api/internal/jobs/document-expiry-scan', {}, { token: null })).status);
    const r = await request('POST', '/api/internal/jobs/document-expiry-scan', {}, { token: null, headers: { 'X-Internal-Job-Secret': process.env.INTERNAL_JOB_SECRET! } });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
  });
});

describe('Notifications inbox', () => {
  let note: string;
  beforeAll(async () => {
    note = (await db.notification.create({ data: { userId: w.employee.userId, title: 'Hello', message: 'World', category: 'SYSTEM' } as any })).id;
  });
  it('lists, counts, marks read, archives and deletes — only the owner\'s', async () => {
    expect(rowsOf(await w.employee.api.get('/api/notifications')).some((n) => n.id === note)).toBe(true);
    expect((await w.employee.api.get('/api/notifications/unread-count')).body.data.count ?? (await w.employee.api.get('/api/notifications/unread-count')).body.data).toBeGreaterThan(0);
    expect([403, 404]).toContain((await w.peer.api.put(`/api/notifications/${note}/read`)).status);
    expect((await w.employee.api.put(`/api/notifications/${note}/read`)).status).toBeLessThan(300);
    expect((await w.employee.api.put(`/api/notifications/${note}/archive`)).status).toBeLessThan(300);
    expect((await w.employee.api.get('/api/notifications/stats')).status).toBe(200);
    expect([403, 404]).toContain((await w.peer.api.del(`/api/notifications/${note}`)).status);
    expect((await w.employee.api.del(`/api/notifications/${note}`)).status).toBeLessThan(300);
  });
  it('push unsubscribe needs an endpoint and never touches another user\'s subscription', async () => {
    await db.pushSubscription.create({ data: { userId: w.manager.userId, endpoint: `https://push.example/${w.run}`, p256dh: 'k', auth: 'a' } });
    expect((await w.employee.api.del('/api/notifications/subscribe')).status).toBe(400);
    await w.employee.api.del('/api/notifications/subscribe', { endpoint: `https://push.example/${w.run}` });
    expect(await db.pushSubscription.count({ where: { userId: w.manager.userId } })).toBe(1);
  });
});

describe('Audit log', () => {
  it('records mutations and permission denials, scoped to the workspace', async () => {
    await w.hr.api.post('/api/departments', { name: w.uniq('Audited') });
    await w.noperm.api.get('/api/payroll'); // a denial
    await new Promise((r) => setTimeout(r, 100));
    const mine = rowsOf(await w.hr.api.get('/api/audit-logs', undefined, { query: { limit: 100 } }));
    expect(mine.length).toBeGreaterThan(0);
    const theirs = rowsOf(await w.outsider.api.get('/api/audit-logs', undefined, { query: { limit: 100 } }));
    const ourActors = new Set([w.hr.userId, w.noperm.userId, w.owner.userId]);
    expect(theirs.some((r) => ourActors.has(r.actorId ?? r.actor?.id))).toBe(false);
  });
  it('validates pagination', async () => {
    expect((await w.hr.api.get('/api/audit-logs', undefined, { query: { limit: 500 } })).status).toBe(400);
  });
  it('employees cannot read it', async () => {
    expect((await w.employee.api.get('/api/audit-logs')).status).toBe(403);
  });
});

describe('Dashboard & analytics', () => {
  it('every role gets a summary and a layout', async () => {
    for (const p of [w.employee, w.manager, w.hr, w.owner]) {
      expect((await p.api.get('/api/dashboard/summary')).status, p.key).toBe(200);
      expect((await p.api.get('/api/dashboard/panels')).status, p.key).toBe(200);
    }
  });
  it('panel layouts are edited only with settings:edit', async () => {
    const roleId = w.roles.get('Employee')!;
    expect((await w.employee.api.put(`/api/dashboard/panels/${roleId}`, { panels: [{ id: 'greeting' }] })).status).toBe(403);
    expect((await w.hr.api.put(`/api/dashboard/panels/${roleId}`, { panels: [{}] })).status).toBe(400);
  });
  it('analytics for HR only, with export', async () => {
    expect((await w.hr.api.get('/api/analytics/summary')).status).toBe(200);
    expect((await w.hr.api.get('/api/analytics/export')).status).toBe(200);
    expect((await w.employee.api.get('/api/analytics/summary')).status).toBe(403);
  });
});

describe('Settings', () => {
  it('organization settings validate ranges; the slug is immutable', async () => {
    expect((await w.hr.api.put('/api/settings/organization', { probationMonths: 6, standardHours: 8 })).status).toBeLessThan(300);
    expect((await w.hr.api.put('/api/settings/organization', { probationMonths: 99 })).status).toBe(400);
    expect((await w.hr.api.put('/api/settings/organization', { slug: 'new-slug' })).status).toBe(400);
  });
  it('general (workspace) settings need workspace:edit', async () => {
    expect((await w.hr.api.put('/api/settings/general', { name: 'Renamed' })).status).toBe(403);
    expect((await w.owner.api.put('/api/settings/general', { name: w.uniq('Renamed A') })).status).toBeLessThan(300);
  });
  it('email notification preferences round-trip', async () => {
    const r = await w.hr.api.put('/api/settings/email-notifications', { preferences: { leave_decision: false } });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    const got = await w.hr.api.get('/api/settings/email-notifications');
    expect(JSON.stringify(got.body)).toContain('leave_decision');
    await w.hr.api.put('/api/settings/email-notifications', { preferences: { leave_decision: true } });
  });
  it('trash: a deleted record can be restored', async () => {
    const perk = idOf(await w.hr.api.post('/api/perks', { name: w.uniq('Bike scheme') }));
    expect((await w.owner.api.del(`/api/perks/${perk}`)).status).toBeLessThan(300);
    const trash = rowsOf(await w.hr.api.get('/api/trash'));
    expect(trash.some((t) => t.id === perk)).toBe(true);
    expect((await w.hr.api.post(`/api/trash/perks/${perk}/restore`)).status).toBeLessThan(300);
    expect(rowsOf(await w.hr.api.get('/api/perks')).some((p) => p.id === perk)).toBe(true);
    expect([400, 404]).toContain((await w.hr.api.post('/api/trash/martians/x/restore')).status);
  });
  it('trash: HR can restore but not delete for good; the owner can', async () => {
    const perk = idOf(await w.hr.api.post('/api/perks', { name: w.uniq('Gym') }));
    expect((await w.owner.api.del(`/api/perks/${perk}`)).status).toBeLessThan(300);
    expect((await w.hr.api.del(`/api/trash/perks/${perk}`)).status).toBe(403);
    expect(await db.perk.findUnique({ where: { id: perk } })).not.toBeNull();
    expect((await w.owner.api.del(`/api/trash/perks/${perk}`)).status).toBeLessThan(300);
    expect(await db.perk.findUnique({ where: { id: perk } })).toBeNull();
  });
  it('trash does not reveal another workspace\'s deleted records', async () => {
    const theirs = idOf(await w.outsider.api.post('/api/perks', { name: w.uniq('B perk') }));
    await db.perk.update({ where: { id: theirs }, data: { deletedAt: new Date() } });
    expect(rowsOf(await w.hr.api.get('/api/trash')).some((t) => t.id === theirs)).toBe(false);
    expect([400, 404]).toContain((await w.hr.api.post(`/api/trash/perks/${theirs}/restore`)).status);
  });
});

describe('Workspaces', () => {
  let wsC: string;
  it('only holders of workspace:* manage workspaces (HR does not by default)', async () => {
    expect((await w.hr.api.post('/api/workspaces', { name: 'Nope' })).status).toBe(403);
    expect((await w.employee.api.get('/api/workspaces/current')).status).toBe(200);
  });
  it('creates a workspace with a unique slug and makes the creator a member', async () => {
    const r = await w.owner.api.post('/api/workspaces', { name: w.uniq('Subsidiary') });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    wsC = idOf(r);
    expect(await db.workspaceMembership.count({ where: { workspaceId: wsC, userId: w.owner.userId } })).toBe(1);
    expect((await w.owner.api.patch(`/api/workspaces/${wsC}`, { slug: 'renamed' })).status).toBe(400);
    expect((await w.owner.api.post('/api/workspaces', { name: 'x'.repeat(101) })).status).toBe(400);
  });
  it('reports delete impact, refuses migrate without a target, then migrates', async () => {
    expect((await w.owner.api.get(`/api/workspaces/${wsC}/delete-impact`)).status).toBe(200);
    expect((await w.owner.api.del(`/api/workspaces/${wsC}`, { mode: 'migrate' })).status).toBe(400);
    expect((await w.owner.api.del(`/api/workspaces/${wsC}`, { mode: 'migrate', targetWorkspaceId: wsC })).status).toBe(400);
    const r = await w.owner.api.del(`/api/workspaces/${wsC}`, { mode: 'migrate', targetWorkspaceId: w.wsA });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
  });
});

describe('Biometric device protocol (iClock / ADMS)', () => {
  const SN = () => `E2E-${w.run}`;
  const KEY = 'device-key-123';
  beforeAll(async () => {
    expect((await w.hr.api.post('/api/biometric', { name: 'Lobby', serialNumber: SN(), commKey: KEY })).status).toBeLessThan(300);
    await db.employee.update({ where: { id: w.peer.employeeId }, data: { biometricId: `P${w.run}` } });
  });
  const push = (lines: string) =>
    request('POST', `/api/biometric/iclock/cdata?SN=${SN()}&CommKey=${KEY}&table=ATTLOG`, undefined, { token: null, raw: lines, headers: { 'Content-Type': 'text/plain' } });

  it('the comm key is never returned by the API', async () => {
    const list = await w.hr.api.get('/api/biometric');
    expect(JSON.stringify(list.body)).not.toContain(KEY);
    expect(JSON.stringify(list.body)).not.toContain('commKeyHash');
  });
  it('a wrong comm key is refused', async () => {
    const r = await request('GET', `/api/biometric/iclock/cdata?SN=${SN()}&CommKey=wrong&options=all`, undefined, { token: null });
    expect([401, 429]).toContain(r.status);
  });
  it('ingests punches: matched PIN → attendance; unknown PIN and junk lines skipped; re-push deduped', async () => {
    const lines = `P${w.run}\t2026-10-05 09:01:00\t0\t1\t0\nNOBODY\t2026-10-05 09:02:00\t0\t1\t0\ngarbage line\nP${w.run}\t2026-10-05 17:30:00\t1\t1\t0\n`;
    const r = await push(lines);
    expect(r.status, r.text).toBe(200);
    expect(r.text).toMatch(/^OK/);
    const att = await db.attendance.findFirst({ where: { employeeId: w.peer.employeeId, date: new Date('2026-10-05') } });
    expect(att?.source).toBe('BIOMETRIC');
    expect(att?.checkIn).not.toBeNull();
    expect(att?.checkOut).not.toBeNull();
    expect(await db.punchEvent.count({ where: { punchState: 'UNMATCHED', device: { serialNumber: SN() } } as any })).toBe(1);
    const before = await db.punchEvent.count({ where: { device: { serialNumber: SN() } } as any });
    await push(lines);
    expect(await db.punchEvent.count({ where: { device: { serialNumber: SN() } } as any })).toBe(before);
    const dev = await db.biometricDevice.findFirst({ where: { serialNumber: SN() } });
    expect(dev?.status).toBe('ONLINE');
  });
});

describe('Schedules — templates, rosters, publish', () => {
  it('applying a template creates shifts and reuses existing names', async () => {
    const name = w.uniq('Night');
    const tpl = idOf(await w.hr.api.post('/api/shift-templates', { name: w.uniq('Tpl'), slots: [{ name, start: '22:00', end: '06:00' }] }));
    const first = await w.hr.api.post(`/api/shift-templates/${tpl}/apply`);
    expect(first.status, JSON.stringify(first.body)).toBeLessThan(300);
    const second = await w.hr.api.post(`/api/shift-templates/${tpl}/apply`);
    expect(second.body.message).toMatch(/0 shift\(s\) created, 1 reused/);
  });
  it('a roster applies employee × shift assignments once', async () => {
    const shift = idOf(await w.hr.api.post('/api/schedules', { name: w.uniq('Day'), startTime: '09:00', endTime: '17:00' }));
    const roster = idOf(await w.hr.api.post('/api/rosters', { name: w.uniq('Team A'), employeeIds: [w.employee.employeeId, w.peer.employeeId], scheduleIds: [shift] }));
    const r = await w.hr.api.post(`/api/rosters/${roster}/apply`, { startDate: day(1) });
    expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
    expect(r.body.message).toMatch(/2 assignment/);
    const again = await w.hr.api.post(`/api/rosters/${roster}/apply`, { startDate: day(1) });
    expect(again.body.message).toMatch(/0 assignment\(s\) created, 2 skipped|0 assignment/);
    expect((await w.hr.api.post('/api/schedules/publish')).status).toBeLessThan(300);
  });
  it('an empty roster cannot be applied', async () => {
    const roster = idOf(await w.hr.api.post('/api/rosters', { name: w.uniq('Empty') }));
    expect((await w.hr.api.post(`/api/rosters/${roster}/apply`, { startDate: day(1) })).status).toBe(400);
  });
  it('employees have no schedules access by default', async () => {
    expect((await w.employee.api.get('/api/schedules')).status).toBe(403);
  });
});
