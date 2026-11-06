import { afterEach, describe, expect, it } from 'bun:test';
import {
  EMAIL_NOTIFICATION_GROUPS,
  getEmailNotificationPreferences,
  isEmailNotificationEnabled,
  saveEmailNotificationPreferences,
} from '../services/emailPreferences';
import {
  createTenantSmtpTransport,
  getEmailDeliverySettings,
  getRuntimeEmailDeliverySettings,
  saveEmailDeliverySettings,
} from '../services/emailDeliverySettings';

type SettingRow = { key: string; value: string; category: string; isSensitive: boolean };

function settingsDb(initial: SettingRow[] = []) {
  const rows = new Map(initial.map((row) => [row.key, row]));
  const db = {
    setting: {
      findMany: async ({ where }: { where: { category: string } }) => [...rows.values()].filter((row) => row.category === where.category),
      findUnique: async ({ where }: { where: { key: string } }) => rows.get(where.key) ?? null,
      upsert: async ({ where, update, create }: { where: { key: string }; update: Partial<SettingRow>; create: SettingRow }) => {
        const row = { ...(rows.get(where.key) ?? create), ...update } as SettingRow;
        rows.set(where.key, row);
        return row;
      },
    },
  };
  return { db: db as never, rows };
}

const originalEncryptionKey = process.env.EMAIL_SETTINGS_ENCRYPTION_KEY;
const originalJwtSecret = process.env.JWT_SECRET;
afterEach(() => {
  if (originalEncryptionKey === undefined) delete process.env.EMAIL_SETTINGS_ENCRYPTION_KEY;
  else process.env.EMAIL_SETTINGS_ENCRYPTION_KEY = originalEncryptionKey;
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
});

describe('tenant email notification preferences', () => {
  it('exposes the four selectable groups and defaults all events on', async () => {
    const { db } = settingsDb();
    const prefs = await getEmailNotificationPreferences(db);
    expect(EMAIL_NOTIFICATION_GROUPS.map((group) => group.id)).toEqual(['projects', 'assets', 'approvals', 'people']);
    expect(Object.keys(prefs)).toHaveLength(8);
    expect(Object.values(prefs).every(Boolean)).toBe(true);
  });

  it('persists independent opt-outs and opt-ins across reads', async () => {
    const { db } = settingsDb();
    const saved = await saveEmailNotificationPreferences(db, { task_assigned: false, expense_decision: false });
    expect(saved.task_assigned).toBe(false);
    expect(saved.project_member_added).toBe(true);
    expect(await isEmailNotificationEnabled(db, 'task_assigned')).toBe(false);
    await saveEmailNotificationPreferences(db, { task_assigned: true });
    expect(await isEmailNotificationEnabled(db, 'task_assigned')).toBe(true);
  });

  it('uses defaults for missing rows and ignores a key in another settings category', async () => {
    const { db } = settingsDb([{ key: 'email.task_assigned', value: 'false', category: 'legacy', isSensitive: false }]);
    expect(await isEmailNotificationEnabled(db, 'task_assigned')).toBe(true);
  });

  it('rejects unknown events and non-boolean values without writing anything', async () => {
    const { db, rows } = settingsDb();
    await expect(saveEmailNotificationPreferences(db, { task_assigned: 'false' } as never)).rejects.toThrow('Invalid email notification preferences');
    await expect(saveEmailNotificationPreferences(db, { unknown_event: true } as never)).rejects.toThrow('Invalid email notification preferences');
    expect(rows.size).toBe(0);
  });
});

describe('tenant email delivery settings', () => {
  it('defaults to Orbita managed delivery and never returns a stored password', async () => {
    const { db } = settingsDb();
    expect(await getEmailDeliverySettings(db)).toMatchObject({ provider: 'orbita', port: 587, secure: false, password: '', hasPassword: false });
  });

  it('encrypts a tenant SMTP password at rest and decrypts it only for runtime use', async () => {
    process.env.EMAIL_SETTINGS_ENCRYPTION_KEY = 'a-stable-test-key-with-more-than-32-characters';
    const { db, rows } = settingsDb();
    const saved = await saveEmailDeliverySettings(db, {
      provider: 'custom_smtp', host: 'smtp.example.test', port: 465, secure: true,
      username: 'mailer', password: 'secret-password', fromEmail: 'people@example.test',
      fromName: 'Example People', replyTo: 'help@example.test',
    });
    const encrypted = rows.get('email.smtp.password')!.value;
    expect(encrypted).not.toContain('secret-password');
    expect(encrypted.startsWith('v1:')).toBe(true);
    expect(saved).toMatchObject({ provider: 'custom_smtp', password: '', hasPassword: true, fromEmail: 'people@example.test' });
    expect((await getRuntimeEmailDeliverySettings(db)).password).toBe('secret-password');
  });

  it('preserves the existing SMTP password when the masked value is submitted', async () => {
    process.env.EMAIL_SETTINGS_ENCRYPTION_KEY = 'a-stable-test-key-with-more-than-32-characters';
    const { db } = settingsDb();
    await saveEmailDeliverySettings(db, { provider: 'custom_smtp', host: 'smtp.example.test', password: 'secret-password', fromEmail: 'people@example.test' });
    await saveEmailDeliverySettings(db, { provider: 'custom_smtp', host: 'smtp.example.test', password: '••••••••••••', fromEmail: 'people@example.test' });
    expect((await getRuntimeEmailDeliverySettings(db)).password).toBe('secret-password');
  });

  it('validates provider, host, port, sender, reply-to, and required credentials', async () => {
    const { db } = settingsDb();
    await expect(saveEmailDeliverySettings(db, { provider: 'other' } as never)).rejects.toThrow('Choose a valid email provider');
    await expect(saveEmailDeliverySettings(db, { provider: 'custom_smtp', host: 'bad host', password: 'p', fromEmail: 'a@example.test' })).rejects.toThrow('valid SMTP host and port');
    await expect(saveEmailDeliverySettings(db, { provider: 'custom_smtp', host: 'smtp.example.test', port: 65536, password: 'p', fromEmail: 'a@example.test' })).rejects.toThrow('valid SMTP host and port');
    await expect(saveEmailDeliverySettings(db, { provider: 'custom_smtp', host: 'smtp.example.test', password: 'p', fromEmail: 'invalid' })).rejects.toThrow('valid sender email');
    await expect(saveEmailDeliverySettings(db, { provider: 'custom_smtp', host: 'smtp.example.test', password: 'p', fromEmail: 'a@example.test', replyTo: 'invalid' })).rejects.toThrow('valid reply-to email');
    await expect(saveEmailDeliverySettings(db, { provider: 'custom_smtp', host: 'smtp.example.test', fromEmail: 'a@example.test' })).rejects.toThrow('SMTP password');
  });

  it('rejects SMTP destinations on loopback, private, and link-local addresses before connecting', async () => {
    const base = { provider: 'custom_smtp' as const, host: '', port: 587, secure: false, username: '', password: '', fromEmail: 'a@example.test', fromName: '', replyTo: '', hasPassword: true };
    for (const host of ['127.0.0.1', '10.0.0.7', '192.168.1.4', '169.254.169.254', '::1', 'fd00::1']) {
      await expect(createTenantSmtpTransport({ ...base, host })).rejects.toThrow('public IP addresses');
    }
  });
});
