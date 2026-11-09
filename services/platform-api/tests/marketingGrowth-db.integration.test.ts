/** Opt-in local database check. All fixtures and API mutations roll back; email transport is mocked. */
import { describe, expect, it, mock } from 'bun:test';
import { PrismaClient } from '@prisma/master-client';
import { ALL_PLATFORM_PERMISSIONS } from '../src/services/platformPermissions';
let transaction: any;
const testDatabase = new Proxy({}, { get(_target, key) { if (key === '$transaction') return async (callback: any) => callback(transaction); const value = transaction?.[key]; return typeof value === 'function' ? value.bind(transaction) : value; } });
mock.module('../src/db', () => ({ masterPrisma: testDatabase }));
mock.module('../src/services/mailer', () => ({ sendPlatformMail: async () => ({ success: true, messageId: 'isolated-test-message' }), getPlatformSettings: async () => ({ fromName: 'Test', fromEmail: 'sender@example.test' }) }));
mock.module('../src/services/emailBranding', () => ({ getEmailLogoUrl: async () => 'https://example.test/logo.png' }));
const router = (await import('../src/routes/marketing')).default;
const { requirePlatformAreaPermission } = await import('../src/middleware/requirePlatformPermission');
const enabled = process.env['RUN_MARKETING_DB_TESTS'] === '1';

describe('Marketing & Growth database workflow', () => {
  (enabled ? it : it.skip)('persists the lead/task/audience/campaign workflow and rolls every fixture back', async () => {
    const prisma = new PrismaClient();
    const rollback = new Error('ROLLBACK_MARKETING_TEST');
    try {
      await prisma.$transaction(async (tx) => {
        transaction = tx;
        const admin = await tx.platformAdmin.create({ data: { name: 'Isolated marketing test', email: `marketing-test-${crypto.randomUUID()}@example.test`, passwordHash: 'test-only-unusable-password-hash', cmsRole: 'OWNER' } });
        const role = await tx.platformRole.create({ data: { name: `Marketing test ${crypto.randomUUID()}`, permissionKeys: ALL_PLATFORM_PERMISSIONS } });
        await tx.platformRoleAssignment.create({ data: { adminId: admin.id, roleId: role.id } });
        const template = await tx.emailTemplate.create({ data: { key: `test-${crypto.randomUUID()}`, name: 'Test template', category: 'GENERAL', subject: 'Hello {{name}}', htmlBody: '<p>Hello {{name}}</p>', variables: [{ key: 'name', required: false }], blocks: [], status: 'PUBLISHED' } });
        async function call(method: string, route: string, body: any = {}, params: any = {}) {
          let status = 200, payload: any, error: any, permitted = false;
          const req: any = { method: method.toUpperCase(), path: route.replace(':id', params.id || 'id'), body, params, query: {}, platformAdmin: { adminId: admin.id, email: admin.email } };
          const res: any = { status(code: number) { status = code; return this; }, json(value: any) { payload = value; return this; } };
          await requirePlatformAreaPermission('marketing')(req, res, () => { permitted = true; });
          if (!permitted) return { status, payload };
          const layer = (router as any).stack.find((item: any) => item.route?.path === route && item.route.methods[method]);
          await layer.route.stack[0].handle(req, res, (reason: unknown) => { error = reason; });
          if (error) throw error;
          return { status, payload };
        }
        const created = await call('post', '/leads', { email: `contact-${crypto.randomUUID()}@example.test`, name: 'Example contact', source: 'TEST_FIXTURE', status: 'SUBSCRIBED', consentSource: 'Isolated test permission' });
        expect(created.status).toBe(201);
        const lead = created.payload.data;
        const task = await call('post', '/leads/:id/tasks', { title: 'Call the contact', dueAt: new Date().toISOString() }, { id: lead.id });
        expect(task.status).toBe(201);
        const updated = await call('put', '/leads/:id', { stage: 'DEMO_COMPLETED', demoAt: new Date().toISOString() }, { id: lead.id });
        expect(updated.payload.data.status).toBe('SUBSCRIBED');
        expect(updated.payload.data.firstContactAt).toBeTruthy();
        const audience = await call('post', '/audiences', { name: 'Isolated demo contacts', rules: { source: 'TEST_FIXTURE', stage: 'DEMO_COMPLETED' } });
        const draft = await call('post', '/campaigns', { title: 'Isolated campaign', templateId: template.id, audienceId: audience.payload.data.id, targetAudience: 'SUBSCRIBERS' });
        expect(draft.status).toBe(201);
        const campaignId = draft.payload.data.id;
        expect((await call('post', '/campaigns/:id/approve', {}, { id: campaignId })).status).toBe(409);
        expect((await call('post', '/campaigns/:id/send-test', { testEmail: 'recipient@example.test' }, { id: campaignId })).status).toBe(200);
        expect((await call('post', '/campaigns/:id/approve', {}, { id: campaignId })).status).toBe(200);
        const queue = await call('post', '/campaigns/:id/broadcast', {}, { id: campaignId });
        expect(queue.status).toBe(200); expect(queue.payload.data.totalRecipients).toBe(1);
        expect((await call('post', '/campaigns/:id/broadcast', {}, { id: campaignId })).status).toBe(409);
        await call('put', '/leads/:id', { name: 'Changed later' }, { id: lead.id });
        const review = await call('get', '/campaigns/:id/review', {}, { id: campaignId });
        expect(review.payload.data.frozen).toBe(true); expect(review.payload.data.preview.subject).toBe('Hello Example contact');
        expect((await call('post', '/campaigns/:id/pause', {}, { id: campaignId })).status).toBe(200);
        expect((await call('post', '/campaigns/:id/cancel', {}, { id: campaignId })).status).toBe(200);
        expect((await tx.marketingRecipient.findFirst({ where: { campaignId } }))?.status).toBe('SKIPPED');
        expect((await call('get', '/stats')).status).toBe(200);
        expect((await call('get', '/audiences')).status).toBe(200);
        expect((await call('get', '/automations')).status).toBe(200);
        expect((await call('get', '/leads')).status).toBe(200);
        const automation = await call('post', '/automations', { name: 'Isolated follow-up', trigger: 'DEMO_COMPLETED', action: 'TASK', delayHours: 24, taskTitle: 'Follow up' });
        expect(automation.status).toBe(201);
        const automationId = automation.payload.data.id;
        expect((await call('put', '/automations/:id', { isActive: true }, { id: automationId })).status).toBe(200);
        expect((await call('put', '/automations/:id', { name: 'Changed', trigger: 'DEMO_COMPLETED', action: 'TASK', delayHours: 12, taskTitle: 'Follow up' }, { id: automationId })).status).toBe(409);
        expect((await call('put', '/automations/:id', { isActive: false }, { id: automationId })).status).toBe(200);
        expect((await call('put', '/automations/:id', { name: 'Changed', trigger: 'DEMO_COMPLETED', action: 'TASK', delayHours: 12, taskTitle: 'Follow up' }, { id: automationId })).status).toBe(200);
        // A separate role can edit assigned contacts without reading another user's contacts.
        const other = await tx.platformAdmin.create({ data: { name: 'Other test owner', email: `other-${crypto.randomUUID()}@example.test`, passwordHash: 'unusable-test-hash' } });
        const privateLead = await tx.marketingLead.create({ data: { email: `private-${crypto.randomUUID()}@example.test`, ownerId: other.id } });
        await tx.platformRole.update({ where: { id: role.id }, data: { permissionKeys: ALL_PLATFORM_PERMISSIONS.filter((permission) => !['marketing.manage_leads', 'marketing.view_all_leads'].includes(permission)) } });
        expect((await call('get', '/leads/:id', {}, { id: privateLead.id })).status).toBe(404);
        expect((await call('get', '/leads/:id', {}, { id: lead.id })).status).toBe(200);
        throw rollback;
      }, { timeout: 30000 });
    } catch (error) { if (error !== rollback) throw error; }
    finally { await prisma.$disconnect(); }
  }, 35000);
});
