import { afterAll, beforeAll, describe, expect, it, mock } from 'bun:test';
import express from 'express';
import { Readable } from 'node:stream';
import jwt from 'jsonwebtoken';

const templateRows: any[] = [];
let settingsRow: any = null;
const createdAssets: any[] = [];
let permissionKeys = ['templates.view', 'templates.manage', 'templates.publish', 'templates.send', 'storage.view', 'storage.view_tenant_media', 'storage.manage_limits'];
const object = { objectKey: 'tenants/acme/documents/report.pdf', sizeBytes: 12, lastModified: new Date('2026-11-01T10:00:00Z') };
const db: any = {
  emailTemplate: {
    findMany: mock(async () => templateRows),
    findUnique: mock(async ({ where }: any) => templateRows.find((row) => row.id === where.id || row.key === where.key) ?? null),
    create: mock(async ({ data }: any) => { const row = { id: `template-${templateRows.length + 1}`, ...data, status: 'DRAFT', version: 1, createdAt: new Date(), updatedAt: new Date(), publishedAt: null }; templateRows.push(row); return row; }),
    update: mock(async ({ where, data }: any) => { const row = templateRows.find((item) => item.id === where.id); Object.assign(row, data); return row; }),
  },
  emailTemplateRevision: { create: mock(async () => ({})) },
  platformSettings: {
    findUnique: mock(async () => settingsRow),
    upsert: mock(async ({ update }: any) => { settingsRow = { ...(settingsRow ?? {}), ...update }; return settingsRow; }),
  },
  platformAdmin: { findUnique: mock(async () => ({ id: 'admin-1', email: 'qa@example.test', name: 'QA', cmsRole: 'OWNER', isActive: true, platformRoles: [{ role: { id: 'qa-role', name: 'QA', description: null, isSystem: false, permissionKeys } }] })) },
  platformAccessEvent: { create: mock(async ({ data }: any) => data) },
  tenantStoragePolicy: {
    findMany: mock(async () => [{ plan: 'STARTER', limitBytes: 50n * 1024n ** 3n }]),
    findUnique: mock(async () => null),
    upsert: mock(async ({ where, update }: any) => ({ plan: where.plan, limitBytes: update.limitBytes })),
  },
  tenantStorageUsage: {
    upsert: mock(async ({ where, update }: any) => ({ tenantId: where.tenantId, overrideLimitBytes: update.overrideLimitBytes })),
  },
  tenant: {
    findMany: mock(async () => [{ id: 'tenant-1', slug: 'acme', name: 'Acme', plan: 'STARTER', storageUsage: { usedBytes: 12n, objectCount: 1, overrideLimitBytes: null, reconciledAt: new Date() } }]),
    findUnique: mock(async ({ where }: any) => where.id === 'tenant-1' ? { id: 'tenant-1', slug: 'acme', name: 'Acme' } : { id: 'tenant-1', slug: 'acme' }),
  },
  cmsMediaAsset: {
    aggregate: mock(async () => ({ _sum: { sizeBytes: 24 }, _count: { _all: 1 } })),
    findMany: mock(async () => [{ id: 'asset-1', filename: 'logo.png', mimeType: 'image/png', sizeBytes: 24, width: 20, height: 20, altText: 'Logo', createdAt: new Date() }]),
    findUnique: mock(async () => ({ storageKey: null, data: Buffer.from('image'), mimeType: 'image/png' })),
    create: mock(async ({ data }: any) => { createdAssets.push(data); return { id: data.id, filename: data.filename, mimeType: data.mimeType, sizeBytes: data.sizeBytes, width: null, height: null, altText: data.altText, createdAt: new Date() }; }),
  },
  $transaction: mock(async (operation: any) => typeof operation === 'function' ? operation(db) : Promise.all(operation)),
};
const sent: any[] = [];
const cmsStorage = {
  isConfigured: () => false,
  put: mock(async () => undefined),
  delete: mock(async () => undefined),
  listTenantObjects: mock(async () => [object, { objectKey: 'tenants/acme/avatars/avatar.png', sizeBytes: 6, lastModified: null }]),
  get: mock(async () => Readable.from(Buffer.from('image'))),
  getTenantObject: mock(async () => ({ stream: Readable.from(Buffer.from('pdf')), size: 3, mimeType: 'application/pdf' })),
};

mock.module('../src/db', () => ({ masterPrisma: db }));
mock.module('../src/services/cmsMediaStorage', () => ({ cmsMediaStorage: cmsStorage }));
mock.module('../src/services/mailer', () => ({ sendPlatformMail: mock(async (message: any) => { sent.push(message); return { success: true, messageId: 'mail-1' }; }) }));

const [{ default: templateRoutes }, { default: storageRoutes }] = await Promise.all([
  import('../src/routes/emailTemplates'),
  import('../src/routes/storage'),
]);
const { permissionForRoute } = await import('../src/middleware/requirePlatformPermission');
const app = express();
app.use(express.json());
app.use('/api/platform/email-templates', templateRoutes);
app.use('/api/platform/storage', storageRoutes);
let server: ReturnType<typeof app.listen>;
let base = '';
const jwtSecret = 'platform-module-test-secret';
process.env['PLATFORM_JWT_SECRET'] = jwtSecret;
const token = jwt.sign({ adminId: 'admin-1', email: 'qa@example.test', role: 'SUPER_ADMIN' }, jwtSecret);

async function call(path: string, method = 'GET', body?: unknown) {
  const response = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.status, headers: response.headers, body: await response.json().catch(() => null) };
}

beforeAll(async () => {
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Failed to start test API');
  base = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => { server.close(); });

describe('platform email template endpoints', () => {
  it('lists templates and creates a draft after sanitizing its HTML', async () => {
    const listing = await call('/api/platform/email-templates');
    expect(listing.status).toBe(200);
    const created = await call('/api/platform/email-templates', 'POST', { name: 'Welcome', subject: 'Hi {{name}}', htmlBody: '<h1>Hello</h1><script>alert(1)</script><a href="javascript:alert(1)" onclick="run()">open</a>', variables: [{ key: 'name', label: 'Name' }] });
    expect(created.status).toBe(201);
    expect(created.body.data.htmlBody).toContain('<h1>Hello</h1>');
    expect(created.body.data.htmlBody).not.toMatch(/script|javascript|onclick/i);
    expect((await call('/api/platform/email-templates', 'POST', { name: 'Bad', subject: '', htmlBody: '<p>missing subject</p>' })).status).toBe(400);
    expect((await call('/api/platform/email-templates', 'POST', { name: 'Welcome', subject: 'again', htmlBody: '<p>body</p>' })).status).toBe(409);
  });

  it('saves revisions as a draft, publishes, blocks sends before publish, then sends one safely escaped recipient', async () => {
    const created = await call('/api/platform/email-templates', 'POST', { name: 'Task update', key: 'task-update', subject: 'Hi {{name}}', htmlBody: '<p>Hello {{name}}</p>', variables: [{ key: 'name', label: 'Name', required: true }] });
    const id = created.body.data.id;
    expect((await call(`/api/platform/email-templates/${id}/send`, 'POST', { recipient: 'person@example.test', variables: { name: 'A' } })).status).toBe(409);
    const updated = await call(`/api/platform/email-templates/${id}`, 'PUT', { subject: 'Hello {{name}}', htmlBody: '<p>Updated {{name}}</p>' });
    expect(updated.body.data.status).toBe('DRAFT');
    expect(updated.body.data.version).toBe(2);
    expect(db.emailTemplateRevision.create).toHaveBeenCalled();
    expect((await call(`/api/platform/email-templates/${id}/publish`, 'POST')).status).toBe(200);
    expect((await call(`/api/platform/email-templates/${id}/send`, 'POST', { recipient: 'bad', variables: {} })).status).toBe(400);
    expect((await call(`/api/platform/email-templates/${id}/send`, 'POST', { recipient: 'person@example.test', variables: {} })).status).toBe(400);
    expect((await call(`/api/platform/email-templates/${id}/send`, 'POST', { recipient: 'person@example.test', variables: { name: 'A', unexpected: 'B' } })).status).toBe(400);
    const sentResponse = await call(`/api/platform/email-templates/${id}/send`, 'POST', { recipient: 'person@example.test', variables: { name: '<img src=x>' } });
    expect(sentResponse.status).toBe(202);
    expect(sent.at(-1).to).toBe('person@example.test');
    expect(sent.at(-1).html).toContain('&lt;img');
    expect(sent.at(-1).logPreviewHtml).toContain('[redacted]');
    expect(sent.at(-1).logPreviewHtml).not.toContain('<img src=x>');
    expect(JSON.stringify(sent.at(-1).metadata)).not.toContain('<img src=x>');
    expect((await call(`/api/platform/email-templates/${id}/archive`, 'POST')).status).toBe(200);
  });
});

describe('email brand logo and images', () => {
  const PNG = 'data:image/png;base64,' + Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]).toString('base64');

  it('uses the default logo until one is chosen, validates it, and can reset', async () => {
    const initial = await call('/api/platform/email-templates/branding');
    expect(initial.status).toBe(200);
    expect(initial.body.data.logoUrl).toBeNull();
    expect(initial.body.data.effectiveLogoUrl).toBe('https://orbitahr.app/brand/orbithr-email-logo-480x144.png');
    expect((await call('/api/platform/email-templates/branding', 'PUT', { logoUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect((await call('/api/platform/email-templates/branding', 'PUT', { logoUrl: 'http://evil.example/logo.png' })).status).toBe(400);
    const set = await call('/api/platform/email-templates/branding', 'PUT', { logoUrl: 'https://cdn.example.test/logo.png' });
    expect(set.status).toBe(200);
    expect(set.body.data.effectiveLogoUrl).toBe('https://cdn.example.test/logo.png');
    const reset = await call('/api/platform/email-templates/branding', 'PUT', { logoUrl: null });
    expect(reset.body.data.logoUrl).toBeNull();
  });

  it('uploads published images to the media library and rejects non-images', async () => {
    const uploaded = await call('/api/platform/email-templates/images', 'POST', { filename: 'logo.png', dataUrl: PNG, altText: 'Logo' });
    expect(uploaded.status).toBe(201);
    expect(uploaded.body.data.url).toMatch(/^\/api\/public\/content\/media\//);
    expect(createdAssets.at(-1).publishedAt).toBeInstanceOf(Date);
    expect((await call('/api/platform/email-templates/images', 'POST', { filename: 'x.png', dataUrl: 'data:image/png;base64,' + Buffer.from('not a png').toString('base64') })).status).toBe(400);
    expect((await call('/api/platform/email-templates/images', 'POST', { filename: 'x.svg', dataUrl: 'data:image/svg+xml;base64,PHN2Zz4=' })).status).toBe(400);
    const listing = await call('/api/platform/email-templates/images');
    expect(listing.status).toBe(200);
    expect(listing.body.data[0].url).toMatch(/^\/api\/public\/content\/media\//);
  });

  it('fills {{brandLogoUrl}} with the chosen logo when sending, and reserves that variable name', async () => {
    expect((await call('/api/platform/email-templates', 'POST', { name: 'Reserved', subject: 'Hi', htmlBody: '<p>x</p>', variables: [{ key: 'brandLogoUrl', label: 'Logo' }] })).status).toBe(400);
    await call('/api/platform/email-templates/branding', 'PUT', { logoUrl: 'https://cdn.example.test/brand.png' });
    const created = await call('/api/platform/email-templates', 'POST', { name: 'Logo mail', subject: 'Hi', htmlBody: '<p><img src="{{brandLogoUrl}}" alt="OrbitaHR" /></p><p>Hello</p>' });
    expect(created.status).toBe(201);
    await call(`/api/platform/email-templates/${created.body.data.id}/publish`, 'POST');
    const sentResponse = await call(`/api/platform/email-templates/${created.body.data.id}/send`, 'POST', { recipient: 'logo@example.test', variables: {} });
    expect(sentResponse.status).toBe(202);
    expect(sent.at(-1).html).toContain('src="https://cdn.example.test/brand.png"');
    await call('/api/platform/email-templates/branding', 'PUT', { logoUrl: null });
  });
});

describe('platform storage endpoints', () => {
  it('returns shared website assets and live tenant usage, and streams a website asset for authorized preview', async () => {
    const overview = await call('/api/platform/storage/overview');
    expect(overview.status).toBe(200);
    expect(overview.body.data.tenants[0].usedBytes).toBe('18');
    expect(overview.body.data.websiteMedia).toEqual({ assetCount: 1, usedBytes: '24' });
    expect(overview.body.data.plans[0].limitBytes).toBe(String(50n * 1024n ** 3n));
    const media = await call('/api/platform/storage/website-media?q=logo');
    expect(media.status).toBe(200);
    expect(media.body.data[0].url).toBe('/api/public/content/media/asset-1');
    const file = await fetch(`${base}/api/platform/storage/website-media/asset-1/file`, { headers: { authorization: `Bearer ${token}` } });
    expect(file.status).toBe(200);
    expect(file.headers.get('content-type')).toBe('image/png');
  });

  it('lists tenant files read-only and streams only an object belonging to the selected tenant', async () => {
    const listing = await call('/api/platform/storage/tenants/tenant-1/objects');
    expect(listing.status).toBe(200);
    expect(listing.body.data.readOnly).toBe(true);
    expect(listing.body.data.objects).toHaveLength(2);
    const denied = await fetch(`${base}/api/platform/storage/tenants/tenant-1/object-file?key=tenants%2Fother%2Fdocuments%2Fa.pdf`, { headers: { authorization: `Bearer ${token}` } });
    expect(denied.status).toBe(404);
    const file = await fetch(`${base}/api/platform/storage/tenants/tenant-1/object-file?key=${encodeURIComponent(object.objectKey)}`, { headers: { authorization: `Bearer ${token}` } });
    expect(file.status).toBe(200);
    expect(file.headers.get('content-type')).toBe('application/pdf');
    expect(db.platformAccessEvent.create).toHaveBeenCalledTimes(2);
    expect(db.platformAccessEvent.create.mock.calls.map(([call]: any[]) => call.data.action)).toEqual(['tenant_storage.media.listed', 'tenant_storage.media.viewed']);
  });

  it('requires a separate tenant media grant', async () => {
    permissionKeys = ['storage.view'];
    const denied = await call('/api/platform/storage/tenants/tenant-1/objects');
    expect(denied.status).toBe(403);
    expect(denied.body.error).toContain('storage.view_tenant_media');
    permissionKeys = ['templates.view', 'templates.manage', 'templates.publish', 'templates.send', 'storage.view', 'storage.view_tenant_media', 'storage.manage_limits'];
  });

  it('validates and saves plan defaults and tenant overrides', async () => {
    expect((await call('/api/platform/storage/limits/STARTER', 'PUT', { limitBytes: '53687091200' })).status).toBe(200);
    expect((await call('/api/platform/storage/limits/UNKNOWN', 'PUT', { limitBytes: '1' })).status).toBe(400);
    expect((await call('/api/platform/storage/limits/FREE', 'PUT', { limitBytes: '-1' })).status).toBe(400);
    expect((await call('/api/platform/storage/tenants/tenant-1/limit', 'PUT', { limitBytes: null })).status).toBe(200);
    expect(db.tenantStorageUsage.upsert).toHaveBeenCalled();
  });
});

describe('platform module permission mapping', () => {
  it('maps every template action and tenant media access to its dedicated grant', () => {
    expect(permissionForRoute('templates', { method: 'GET', path: '/' })).toBe('templates.view');
    expect(permissionForRoute('templates', { method: 'POST', path: '/new' })).toBe('templates.manage');
    expect(permissionForRoute('templates', { method: 'PUT', path: '/id' })).toBe('templates.manage');
    expect(permissionForRoute('templates', { method: 'POST', path: '/id/publish' })).toBe('templates.publish');
    expect(permissionForRoute('templates', { method: 'POST', path: '/id/send' })).toBe('templates.send');
    expect(permissionForRoute('storage', { method: 'GET', path: '/website-media' })).toBe('storage.view');
    expect(permissionForRoute('storage', { method: 'GET', path: '/tenants/t1/objects' })).toBe('storage.view_tenant_media');
    expect(permissionForRoute('storage', { method: 'GET', path: '/tenants/t1/object-file' })).toBe('storage.view_tenant_media');
    expect(permissionForRoute('storage', { method: 'PUT', path: '/limits/STARTER' })).toBe('storage.manage_limits');
    expect(permissionForRoute('storage', { method: 'PUT', path: '/tenants/t1/limit' })).toBe('storage.manage_limits');
    expect(permissionForRoute('storage', { method: 'DELETE', path: '/tenants/t1/objects' })).toBeNull();
  });
});
