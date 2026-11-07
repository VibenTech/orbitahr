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

const { sendPlatformMail } = await import('../src/services/mailer');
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
});
