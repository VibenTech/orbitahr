import { afterAll, beforeEach, describe, expect, it, mock } from 'bun:test';
import { ALL_PLATFORM_PERMISSIONS } from '../src/services/platformPermissions';

const originalSecret = process.env['PLATFORM_JWT_SECRET'];
afterAll(() => { if (originalSecret === undefined) delete process.env['PLATFORM_JWT_SECRET']; else process.env['PLATFORM_JWT_SECRET'] = originalSecret; });
const leads = new Map<string, any>(), campaigns = new Map<string, any>(), recipients = new Map<string, any>();
let dueRuns: any[] = [], actorActive = true;
const sent: any[] = [], activities: any[] = [];
let sendResult: any = { success: true, messageId: 'provider-id' };
const matches = (row: any, where: any = {}) => Object.entries(where).every(([key, value]: [string, any]) => {
  if (key === 'campaign') return matches(campaigns.get(row.campaignId), value);
  if (value && typeof value === 'object' && !(value instanceof Date)) { if (value.in) return value.in.includes(row[key]); if (value.lte) return new Date(row[key]) <= value.lte; if (value.lt) return row[key] && new Date(row[key]) < value.lt; if (value.not !== undefined) return row[key] !== value.not; }
  return row[key] === value;
});
function update(row: any, data: any) { for (const [key, value] of Object.entries(data)) row[key] = value && typeof value === 'object' && 'increment' in value ? (row[key] || 0) + Number(value.increment) : value; return row; }
const db: any = {
  platformAdmin: { findUnique: async () => ({ id: 'actor', name: 'Test user', email: 'actor@example.test', cmsRole: 'OWNER', isActive: actorActive, platformRoles: [{ role: { id: 'role', permissionKeys: ALL_PLATFORM_PERMISSIONS } }] }), findFirst: async ({ where }: any) => ({ id: where.id, isActive: true }) },
  marketingLead: {
    findUnique: async ({ where }: any) => [...leads.values()].find((lead) => matches(lead, where)) || null,
    findFirst: async ({ where }: any) => [...leads.values()].find((lead) => matches(lead, where)) || null,
    findMany: async ({ where }: any) => [...leads.values()].filter((lead) => matches(lead, where)),
    count: async ({ where }: any) => [...leads.values()].filter((lead) => matches(lead, where)).length,
    create: async ({ data }: any) => { const lead = { id: `lead-${leads.size + 1}`, ...data }; leads.set(lead.id, lead); return lead; },
    update: async ({ where, data }: any) => update(leads.get(where.id), data),
  },
  marketingCampaign: {
    findUnique: async ({ where }: any) => campaigns.get(where.id) || null,
    findMany: async ({ where }: any) => [...campaigns.values()].filter((row) => matches(row, where)),
    updateMany: async ({ where, data }: any) => { let count = 0; for (const row of campaigns.values()) if (matches(row, where)) { update(row, data); count++; } return { count }; },
  },
  marketingRecipient: {
    findFirst: async ({ where }: any) => { const row = [...recipients.values()].find((item) => matches(item, where)); return row ? { ...row, campaign: { ...campaigns.get(row.campaignId) } } : null; },
    update: async ({ where, data }: any) => update(recipients.get(where.id), data),
    updateMany: async ({ where, data }: any) => { let count = 0; for (const row of recipients.values()) if (matches(row, where)) { update(row, data); count++; } return { count }; },
    groupBy: async ({ where }: any) => { const counts: Record<string, number> = {}; for (const row of recipients.values()) if (matches(row, where)) counts[row.status] = (counts[row.status] || 0) + 1; return Object.entries(counts).map(([status, _count]) => ({ status, _count })); },
  },
  marketingActivity: { create: async ({ data }: any) => { activities.push(data); return data; } },
  marketingAutomation: { findMany: async () => [] },
  marketingAutomationRun: { findMany: async () => dueRuns, findFirst: async () => ({ automation: { isActive: false, trigger: 'NEW_LEAD' } }), upsert: async () => ({}), updateMany: async () => ({ count: 1 }) },
  $transaction: async (fn: any) => fn(db),
};
mock.module('../src/db', () => ({ masterPrisma: db }));
mock.module('../src/services/mailer', () => ({ sendPlatformMail: async (options: any) => { sent.push(options); return sendResult; }, getPlatformSettings: async () => ({}) }));
mock.module('../src/services/emailBranding', () => ({ getEmailLogoUrl: async () => 'https://example.test/logo.png' }));
const core = await import('../src/services/marketingCore');
const { runMarketingWorker } = await import('../src/services/marketingWorker');
const router = (await import('../src/routes/marketing')).default;
const { permissionForRoute } = await import('../src/middleware/requirePlatformPermission');
async function route(method: string, path: string, body: any, params: any = {}) {
  const layer = (router as any).stack.find((item: any) => item.route?.path === path && item.route.methods[method]);
  let status = 200, payload: any, caught: any;
  const res: any = { status(value: number) { status = value; return this; }, json(value: any) { payload = value; return this; } };
  await layer.route.stack[0].handle({ body, params, platformAdmin: { adminId: 'actor', email: 'actor@example.test' } }, res, (error: any) => { caught = error; });
  if (caught) throw caught;
  return { status, body: payload };
}
function fixture() {
  leads.set('lead', { id: 'lead', email: 'contact@example.test', name: 'A <B>', company: 'Example', phone: '', country: '', industry: '', ownerId: 'actor', status: 'SUBSCRIBED', stage: 'NEW' });
  campaigns.set('campaign', { id: 'campaign', title: 'Example', subject: 'Hello {{name}}', contentHtml: '<p>Hello {{name}}</p>', previewText: null, templateVariables: {}, status: 'QUEUED', queuedById: 'actor', targetAudience: 'SUBSCRIBERS', sentCount: 0 });
  recipients.set('recipient', { id: 'recipient', campaignId: 'campaign', leadId: 'lead', email: 'contact@example.test', variables: { name: 'Frozen name' }, status: 'PENDING', availableAt: new Date(0), attempts: 0, lockedAt: null });
}
beforeEach(() => { leads.clear(); campaigns.clear(); recipients.clear(); dueRuns = []; sent.length = 0; activities.length = 0; actorActive = true; sendResult = { success: true, messageId: 'provider-id' }; process.env['PLATFORM_JWT_SECRET'] = 'isolated-marketing-unit-test-secret'; });

describe('marketing subscription and audiences', () => {
  it('preserves an existing unsubscribed contact when adding a duplicate', async () => {
    leads.set('lead', { id: 'lead', email: 'contact@example.test', status: 'UNSUBSCRIBED', ownerId: 'actor' });
    const result = await route('post', '/leads', { email: 'Contact@Example.test', name: 'Changed', status: 'SUBSCRIBED', consentSource: 'Import' });
    expect(result.status).toBe(200); expect(result.body.data.duplicate).toBe(true); expect(leads.get('lead').status).toBe('UNSUBSCRIBED');
  });
  it('requires recorded permission before subscribing a new contact', async () => {
    const result = await route('post', '/leads', { email: 'new@example.test', status: 'SUBSCRIBED' });
    expect(result.status).toBe(400); expect(leads.size).toBe(0);
  });
  it('excludes unsubscribed and suppressed contacts from campaign audiences', async () => {
    for (const status of ['SUBSCRIBED', 'UNSUBSCRIBED', 'SUPPRESSED', 'NOT_SUBSCRIBED']) leads.set(status, { id: status, email: `${status}@example.test`, status });
    const result = await core.campaignAudience({ audienceId: null, targetAudience: 'SUBSCRIBERS' });
    expect(result.total).toBe(4); expect(result.eligible).toBe(1); expect(result.excluded).toBe(3);
  });
  it('rejects invalid audience criteria and escapes personalized content', () => {
    expect(() => core.audienceRules({ stage: 'INVALID' })).toThrow();
    const content = core.campaignContent({ subject: '{{name}}', contentHtml: '<p>{{name}}</p><script>bad()</script>', previewText: null, templateVariables: {} }, { name: '<b>Test</b>', company: '', email: 'a@example.test', phone: '', country: '', industry: '' });
    expect(content.html).toContain('&lt;b&gt;Test&lt;/b&gt;'); expect(content.html).not.toContain('<script>');
  });
  it('validates unsubscribe signatures without accepting a different contact id', () => {
    const token = core.unsubscribeToken('lead'); expect(core.verifyUnsubscribe('lead', token)).toBe(true); expect(core.verifyUnsubscribe('other', token)).toBe(false); expect(core.verifyUnsubscribe('lead', 'invalid')).toBe(false);
  });
});

describe('durable campaign sending', () => {
  it('uses frozen personalization and sends each recipient once', async () => {
    fixture(); await runMarketingWorker(); await runMarketingWorker();
    expect(sent.length).toBe(1); expect(sent[0].subject).toBe('Hello Frozen name'); expect(sent[0].html).toContain('Unsubscribe'); expect(sent[0].headers['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click'); expect(recipients.get('recipient').status).toBe('ACCEPTED'); expect(campaigns.get('campaign').status).toBe('COMPLETED');
  });
  it('rechecks subscription immediately before dispatch', async () => {
    fixture(); leads.get('lead').status = 'UNSUBSCRIBED'; await runMarketingWorker(); expect(sent.length).toBe(0); expect(recipients.get('recipient').status).toBe('SKIPPED');
  });
  it('does not dispatch paused or future-scheduled recipients', async () => {
    fixture(); campaigns.get('campaign').status = 'PAUSED'; await runMarketingWorker(); expect(sent.length).toBe(0); campaigns.get('campaign').status = 'SCHEDULED'; recipients.get('recipient').availableAt = new Date(Date.now() + 3600000); await runMarketingWorker(); expect(sent.length).toBe(0);
  });
  it('pauses queued sends if the responsible account is no longer active', async () => {
    fixture(); actorActive = false; await runMarketingWorker(); expect(sent.length).toBe(0); expect(campaigns.get('campaign').status).toBe('PAUSED');
  });
  it('records bounded retries and never reports failures as accepted', async () => {
    fixture(); sendResult = { success: false, error: 'Provider unavailable' }; recipients.get('recipient').attempts = 2; await runMarketingWorker(); expect(recipients.get('recipient').status).toBe('FAILED'); expect(campaigns.get('campaign').status).toBe('FAILED'); expect(campaigns.get('campaign').sentCount).toBe(0);
  });
  it('does not retry an ambiguous SMTP DATA outcome', async () => { fixture(); sendResult = { success: false, uncertain: true, error: 'Connection lost after DATA' }; await runMarketingWorker(); expect(recipients.get('recipient').status).toBe('UNCERTAIN'); });
  it('does not blindly resend an abandoned dispatch with an unknown outcome', async () => {
    fixture(); recipients.get('recipient').status = 'PROCESSING'; recipients.get('recipient').lockedAt = new Date(0); await runMarketingWorker(); expect(sent.length).toBe(0); expect(recipients.get('recipient').status).toBe('UNCERTAIN');
  });
  it('stops pending automation email when the automation is disabled', async () => {
    fixture(); campaigns.get('campaign').targetAudience = 'AUTOMATION'; await runMarketingWorker(); expect(sent.length).toBe(0); expect(recipients.get('recipient').status).toBe('SKIPPED');
  });
});

describe('marketing action permission mapping', () => {
  it('separates lead editing, exporting, tasks, approval, and sending', () => {
    for (const [method, path, permission] of [['PUT', '/leads/id', 'marketing.edit_leads'], ['GET', '/leads/export', 'marketing.export_leads'], ['POST', '/leads/id/tasks', 'marketing.manage_tasks'], ['POST', '/campaigns/id/approve', 'marketing.approve'], ['POST', '/campaigns/id/broadcast', 'marketing.broadcast'], ['POST', '/automations', 'marketing.manage_automations']]) expect(permissionForRoute('marketing', { method: method!, path: path! })).toBe(permission);
    expect(permissionForRoute('marketing', { method: 'DELETE', path: '/leads/id' })).toBeNull();
  });
});
