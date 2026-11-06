import { afterEach, describe, expect, it } from 'bun:test';
import { SettingsController } from '../controllers/settingsController';

function makeDb() {
  const rows = new Map<string, { key: string; value: string; category: string; isSensitive: boolean }>();
  const db = {
    setting: {
      findMany: async ({ where }: any) => [...rows.values()].filter((row) => row.category === where.category),
      findUnique: async ({ where }: any) => rows.get(where.key) ?? null,
      upsert: async ({ where, update, create }: any) => {
        const row = { ...(rows.get(where.key) ?? create), ...update };
        rows.set(where.key, row);
        return row;
      },
    },
    tenantConfig: { findUnique: async () => ({ name: 'Acme Workforce' }) },
  } as any;
  return { db, rows };
}

function request(db: any, body: unknown = {}) {
  return { db, body } as any;
}

function response() {
  const result: any = { statusCode: 200, status(code: number) { result.statusCode = code; return result; }, json(body: unknown) { result.body = body; return result; } };
  return result;
}

const originalEncryptionKey = process.env.EMAIL_SETTINGS_ENCRYPTION_KEY;
afterEach(() => {
  if (originalEncryptionKey === undefined) delete process.env.EMAIL_SETTINGS_ENCRYPTION_KEY;
  else process.env.EMAIL_SETTINGS_ENCRYPTION_KEY = originalEncryptionKey;
});

describe('tenant email settings controller actions', () => {
  const controller = new SettingsController();

  it('returns all four notification groups and persisted preferences', async () => {
    const { db } = makeDb();
    await controller.updateEmailNotificationSettings(request(db, { preferences: { task_assigned: false } }), response());
    const res = response();
    await controller.getEmailNotificationSettings(request(db), res);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.groups.map((group: any) => group.id)).toEqual(['projects', 'assets', 'approvals', 'people']);
    expect(res.body.data.preferences.task_assigned).toBe(false);
  });

  it('returns 400 for an invalid notification key instead of storing it', async () => {
    const { db, rows } = makeDb();
    const res = response();
    await controller.updateEmailNotificationSettings(request(db, { preferences: { smtp_password: true } }), res);
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(rows.size).toBe(0);
  });

  it('reads and saves tenant-scoped delivery settings without returning the SMTP secret', async () => {
    process.env.EMAIL_SETTINGS_ENCRYPTION_KEY = 'controller-test-key-with-more-than-32-characters';
    const { db } = makeDb();
    const save = response();
    await controller.updateEmailDeliverySettings(request(db, { settings: {
      provider: 'custom_smtp', host: 'smtp.example.test', port: 587,
      username: 'mailer', password: 'tenant-secret', fromEmail: 'people@example.test', fromName: 'Acme People',
    } }), save);
    expect(save.statusCode).toBe(200);
    expect(save.body.data.settings.password).toBe('');
    expect(save.body.data.settings.hasPassword).toBe(true);
    const read = response();
    await controller.getEmailDeliverySettings(request(db), read);
    expect(read.body.data.settings).toMatchObject({ provider: 'custom_smtp', host: 'smtp.example.test', hasPassword: true, password: '' });
  });

  it('maps invalid custom SMTP settings to 400 and blocks Orbita test sends', async () => {
    const { db } = makeDb();
    const invalid = response();
    await controller.updateEmailDeliverySettings(request(db, { settings: { provider: 'custom_smtp', host: 'localhost' } }), invalid);
    expect(invalid.statusCode).toBe(400);
    const test = response();
    await controller.testEmailDeliverySettings(request(db, { recipient: 'qa@example.test' }), test);
    expect(test.statusCode).toBe(400);
    expect(test.body.message).toContain('Select your own SMTP server');
  });
});
