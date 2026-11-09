import { afterAll, beforeAll, describe, expect, it, mock } from 'bun:test';

const logRows: any[] = [];
const transportSend = mock(async () => ({ messageId: 'should-not-send' }));
const createTransport = mock(() => ({ sendMail: transportSend }));
let smtpSettings: any = null;

mock.module('../src/index', () => ({
  masterPrisma: {
    platformSettings: {
      findUnique: mock(async () => smtpSettings),
      create: mock(async ({ data }: any) => data),
    },
    mailLog: { create: mock(async ({ data }: any) => { logRows.push(data); return data; }) },
  },
}));
mock.module('nodemailer', () => ({ default: { createTransport } }));

const { sendPlatformMail, testSmtpConnection } = await import('../src/services/mailer');
const originalEnv = Object.fromEntries(['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'RESEND_API_KEY'].map((key) => [key, process.env[key]]));

beforeAll(() => {
  for (const key of Object.keys(originalEnv)) delete process.env[key];
  smtpSettings = null;
});
afterAll(() => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe('template email provider selection', () => {
  it('fails without a configured provider instead of reporting stream capture as delivery', async () => {
    const result = await sendPlatformMail({ to: 'recipient@example.test', subject: 'Hello', html: '<p>Hello</p>', type: 'TEMPLATE' });
    expect(result.success).toBe(false);
    expect(result.error).toContain('Configure a mail provider');
    expect(logRows.at(-1).status).toBe('FAILED');
    expect(createTransport).not.toHaveBeenCalled();
    expect(transportSend).not.toHaveBeenCalled();
  });

  it('rejects campaign sends without a real mail provider', async () => {
    const result = await sendPlatformMail({ to: 'recipient@example.test', subject: 'Campaign', html: '<p>Campaign</p>', type: 'CAMPAIGN' });
    expect(result.success).toBe(false);
    expect(logRows.at(-1).status).toBe('FAILED');
  });

  it('uses an unauthenticated SMTP host instead of the in-memory stream transport', async () => {
    smtpSettings = { smtpHost: '127.0.0.1', smtpPort: 1025, fromEmail: 'qa@example.test', fromName: 'QA' };
    const result = await sendPlatformMail({ to: 'recipient@example.test', subject: 'SMTP sink', html: '<p>SMTP sink</p>', type: 'TEMPLATE' });
    expect(result.success).toBe(true);
    expect(createTransport.mock.calls.at(-1)?.[0]).toMatchObject({ host: '127.0.0.1', port: 1025 });
    expect(createTransport.mock.calls.at(-1)?.[0]).not.toHaveProperty('streamTransport');
    expect(logRows.at(-1).metadata.provider).toBe('smtp');
  });

  it('sends a plain-text diagnostic email and records its actual content', async () => {
    const sendMail = mock(async () => ({ messageId: 'simple-test' }));
    createTransport.mockImplementation(() => ({ verify: mock(async () => true), sendMail }));
    const result = await testSmtpConnection({ smtpHost: 'smtp.example.test', smtpPort: 587 }, 'recipient@example.test', 'simple');
    expect(result.success).toBe(true);
    expect(sendMail.mock.calls[0]?.[0]).toMatchObject({
      to: 'recipient@example.test',
      subject: 'OrbitaHR simple email test',
      text: 'This is a simple test email from OrbitaHR. Your SMTP connection is working.',
    });
    expect(sendMail.mock.calls[0]?.[0].html).toBeUndefined();
    expect(logRows.at(-1).subject).toBe('OrbitaHR simple email test');
    expect(logRows.at(-1).metadata.previewText).toContain('simple test email');
  });

  it('redacts SMTP credentials from delivery errors and logs', async () => {
    smtpSettings = { smtpHost: 'smtp.example.test', smtpPort: 587, smtpUser: 'mailer-user', smtpPass: 'smtp-secret', fromEmail: 'noreply@example.test', fromName: 'QA' };
    createTransport.mockImplementation(() => ({ sendMail: mock(async () => { throw new Error('Authentication failed: smtp-secret for mailer-user'); }) }));
    const result = await sendPlatformMail({ to: 'recipient@example.test', subject: 'Hello', html: '<p>Hello</p>', type: 'TEMPLATE' });
    expect(result.success).toBe(false);
    expect(result.error).not.toContain('smtp-secret');
    expect(result.error).not.toContain('mailer-user');
    expect(logRows.at(-1).error).not.toContain('smtp-secret');
    expect(logRows.at(-1).error).not.toContain('mailer-user');
  });

  it('redacts SMTP credentials from connection diagnostics and failure logs', async () => {
    createTransport.mockImplementation(() => ({ verify: mock(async () => { throw new Error('Authentication failed for mailer-user: smtp-secret'); }) }));
    const result = await testSmtpConnection({ smtpHost: 'smtp.example.test', smtpPort: 587, smtpUser: 'mailer-user', smtpPass: 'smtp-secret' }, 'recipient@example.test');
    expect(result.success).toBe(false);
    expect(JSON.stringify(result)).not.toContain('smtp-secret');
    expect(JSON.stringify(result)).not.toContain('mailer-user');
    expect(logRows.at(-1).error).not.toContain('smtp-secret');
    expect(logRows.at(-1).error).not.toContain('mailer-user');
  });
});
