import nodemailer from 'nodemailer';
import { masterPrisma } from '../index';
import { Resend } from 'resend';
import { applyEmailLogo, EMAIL_THEME } from '@orbitahr/shared-types';
import { getEmailLogoUrl } from './emailBranding';
import { renderBrandedEmail, renderBrandedEmailText, SUPPORT_EMAIL, type EmailDetail, type EmailSpec } from './emailLayout';

export interface SmtpSettings {
  smtpHost?: string | null;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string | null;
  smtpPass?: string | null;
  fromEmail?: string;
  fromName?: string;
  replyTo?: string | null;
  preset?: string;
  autoConfirmDemo?: boolean;
  notifyAdminOnDemo?: boolean;
  adminNotificationEmail?: string;
  sendCredentialsOnCreate?: boolean;
}

export interface SendMailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  type: 'DEMO_CONFIRMATION' | 'DEMO_ADMIN_ALERT' | 'TENANT_CREDENTIALS' | 'CAMPAIGN' | 'TEST' | 'TEMPLATE';
  metadata?: Record<string, unknown>;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  logPreviewHtml?: string;
  logPreviewText?: string;
}

// ── Default Platform Settings Singleton ─────────────────────────────────────
export async function getPlatformSettings(): Promise<SmtpSettings> {
  let settings = await masterPrisma.platformSettings.findUnique({
    where: { id: 'default' },
  });

  if (!settings) {
    settings = await masterPrisma.platformSettings.create({
      data: {
        id: 'default',
        smtpHost: process.env['SMTP_HOST'] ?? null,
        smtpPort: Number(process.env['SMTP_PORT'] ?? '587') || 587,
        smtpSecure: process.env['SMTP_SECURE'] === 'true',
        smtpUser: process.env['SMTP_USER'] ?? null,
        smtpPass: process.env['SMTP_PASS'] ?? null,
        fromEmail: process.env['RESEND_FROM_EMAIL'] ?? 'noreply@orbitahr.app',
        fromName: 'OrbitaHR',
        adminNotificationEmail: process.env['PLATFORM_NOTIFY_EMAIL'] ?? 'admin@orbitahr.app',
        autoConfirmDemo: true,
        notifyAdminOnDemo: true,
        sendCredentialsOnCreate: true,
      },
    });
  }

  return settings;
}

// ── Transporter Builder ─────────────────────────────────────────────────────
export function createTransporter(settings: SmtpSettings) {
  if (settings.smtpHost) {
    const auth = settings.smtpUser && settings.smtpPass
      ? { user: settings.smtpUser, pass: settings.smtpPass }
      : undefined;
    return nodemailer.createTransport({
      connectionTimeout: 15000,
      greetingTimeout: 15000,
      socketTimeout: 30000,
      host: settings.smtpHost,
      port: settings.smtpPort || 587,
      secure: settings.smtpSecure || settings.smtpPort === 465,
      ...(auth ? { auth } : {}),
      tls: {
        rejectUnauthorized: process.env['NODE_ENV'] === 'production',
      },
    });
  }

  // Fallback dev mock or console transporter
  return nodemailer.createTransport({
    streamTransport: true,
    newline: 'unix',
    buffer: true,
  });
}

// ── Central Send Mail Function ──────────────────────────────────────────────
export async function sendPlatformMail(options: SendMailOptions): Promise<{ success: boolean; messageId?: string; error?: string; uncertain?: boolean }> {
  // Every branded email carries the {{brandLogoUrl}} placeholder; fill it with the current brand logo.
  const logoUrl = await getEmailLogoUrl();
  options = {
    ...options,
    html: applyEmailLogo(options.html, logoUrl),
    ...(options.logPreviewHtml !== undefined ? { logPreviewHtml: applyEmailLogo(options.logPreviewHtml, logoUrl) } : {}),
  };
  const settings = await getPlatformSettings();
  const from = `"${settings.fromName || 'OrbitaHR'}" <${settings.fromEmail || 'noreply@orbitahr.app'}>`;
  const smtpConfigured = Boolean(settings.smtpHost);
  const resendApiKey = process.env['RESEND_API_KEY'];
  const resendConfigured = Boolean(resendApiKey?.startsWith('re_'));
  const logMetadata = {
    ...options.metadata,
    previewHtml: options.logPreviewHtml ?? options.html,
    ...(options.logPreviewText ?? options.text
      ? { previewText: options.logPreviewText ?? options.text }
      : {}),
  };

  const safeError = (error: unknown) => {
    let message = error instanceof Error ? error.message : String(error);
    for (const secret of [settings.smtpPass, settings.smtpUser, resendApiKey]) {
      if (secret && secret.length >= 4) message = message.split(secret).join('[redacted]');
    }
    return message.slice(0, 1000) || 'Mail delivery failed';
  };

  // Template sends are user initiated and must never report success through the
  // development stream transport, which only captures a message locally.
  if (['TEMPLATE', 'CAMPAIGN'].includes(options.type) && !smtpConfigured && !resendConfigured) {
    const error = 'Configure a mail provider before sending emails';
    await masterPrisma.mailLog.create({
      data: { to: options.to, subject: options.subject, emailType: options.type, status: 'FAILED', error, metadata: logMetadata as any },
    });
    return { success: false, error };
  }

  let providerAccepted = false;
  let acceptedMessageId: string | undefined;
  // 1. Try Resend if configured via env
  if (resendConfigured && !smtpConfigured) {
    try {
      const resend = new Resend(resendApiKey);
      const data = await resend.emails.send({
        from: settings.fromEmail || process.env['RESEND_FROM_EMAIL'] || 'noreply@orbitahr.app',
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
        replyTo: settings.replyTo || undefined,
        headers: options.headers,
      }, options.idempotencyKey ? { idempotencyKey: options.idempotencyKey } : undefined);

      if (data.error) throw new Error(data.error.message || 'Resend rejected the email');
      providerAccepted = true;
      acceptedMessageId = data.data?.id;

      await masterPrisma.mailLog.create({
        data: {
          to: options.to,
          subject: options.subject,
          emailType: options.type,
          status: 'SENT',
          metadata: { ...logMetadata, provider: 'resend', messageId: data.data?.id } as any,
        },
      });

      return { success: true, messageId: data.data?.id };
    } catch (err: any) {
      if (providerAccepted) { console.error('[mailer] Accepted email audit failed:', safeError(err)); return { success: true, messageId: acceptedMessageId }; }
      console.error('[mailer] Resend error:', safeError(err));
      await masterPrisma.mailLog.create({
        data: {
          to: options.to,
          subject: options.subject,
          emailType: options.type,
          status: 'FAILED',
          error: safeError(err),
          metadata: logMetadata as any,
        },
      });
      if (['TEMPLATE', 'CAMPAIGN'].includes(options.type) && !smtpConfigured) {
        return { success: false, error: safeError(err) };
      }
      // Fall through to SMTP if configured
    }
  }

  // 2. SMTP Transport
  try {
    const transporter = createTransporter(settings);
    const info = await transporter.sendMail({
      from,
      to: options.to,
      replyTo: settings.replyTo || undefined,
      subject: options.subject,
      html: options.html,
      text: options.text,
      headers: options.headers,
    });
    providerAccepted = true;
    acceptedMessageId = info.messageId;

    await masterPrisma.mailLog.create({
      data: {
        to: options.to,
        subject: options.subject,
        emailType: options.type,
        status: 'SENT',
        metadata: { ...logMetadata, provider: settings.smtpHost ? 'smtp' : 'stream', messageId: info.messageId } as any,
      },
    });

    return { success: true, messageId: info.messageId };
  } catch (err: any) {
    if (providerAccepted) { console.error('[mailer] Accepted email audit failed:', safeError(err)); return { success: true, messageId: acceptedMessageId }; }
    console.error('[mailer] SMTP send error:', safeError(err));
    await masterPrisma.mailLog.create({
      data: {
        to: options.to,
        subject: options.subject,
        emailType: options.type,
        status: 'FAILED',
        error: safeError(err),
        metadata: logMetadata as any,
      },
    });
    return { success: false, error: safeError(err), uncertain: err?.command === 'DATA' && !err?.responseCode };
  }
}

// ── Test Connection Diagnostics ─────────────────────────────────────────────
export async function testSmtpConnection(
  settings: SmtpSettings,
  recipientEmail: string,
  testFormat: 'styled' | 'simple' = 'styled',
): Promise<{ success: boolean; logs: string[]; error?: string }> {
  const logs: string[] = [];
  logs.push(`[${new Date().toISOString()}] Initializing test handshake for host: ${settings.smtpHost || '(mock/stream)'}:${settings.smtpPort}`);

  try {
    const transporter = createTransporter(settings);
    
    if (settings.smtpHost) {
      logs.push(`[${new Date().toISOString()}] Verifying SMTP socket connection${settings.smtpUser ? ' with authentication' : ' without authentication'}.`);
      await transporter.verify();
      logs.push(`[${new Date().toISOString()}] SMTP socket handshake verified successfully.`);
    } else {
      logs.push(`[${new Date().toISOString()}] Using stream/mock transporter for verification.`);
    }

    const testMail = testFormat === 'simple' ? getSimpleSmtpTestTemplate() : getSmtpTestTemplate(settings);

    logs.push(`[${new Date().toISOString()}] Dispatching test email payload to ${recipientEmail}`);
    const from = `"${settings.fromName || 'OrbitaHR'}" <${settings.fromEmail || 'noreply@orbitahr.app'}>`;
    await transporter.sendMail({
      from,
      to: recipientEmail,
      subject: testMail.subject,
      html: testMail.html,
      text: testMail.text,
    });

    logs.push(`[${new Date().toISOString()}] Test message delivered successfully to ${recipientEmail}`);

    await masterPrisma.mailLog.create({
      data: {
        to: recipientEmail,
        subject: testMail.subject,
        emailType: 'TEST',
        status: 'SENT',
        metadata: {
          host: settings.smtpHost,
          port: settings.smtpPort,
          previewHtml: testMail.html,
          previewText: testMail.text,
        },
      },
    });

    return { success: true, logs };
  } catch (err: any) {
    let errorMsg = err?.message || String(err);
    for (const secret of [settings.smtpUser, settings.smtpPass, process.env['RESEND_API_KEY']]) {
      if (secret && secret.length >= 4) errorMsg = errorMsg.split(secret).join('[redacted]');
    }
    logs.push(`[${new Date().toISOString()}] ERROR: Connection failed: ${errorMsg}`);
    
    await masterPrisma.mailLog.create({
      data: {
        to: recipientEmail,
        subject: 'OrbitaHR Mail Server Test — Failed',
        emailType: 'TEST',
        status: 'FAILED',
        error: errorMsg,
      },
    });

    return { success: false, error: errorMsg, logs };
  }
}

// ── Email Templates ─────────────────────────────────────────────────────────
// All platform emails use the shared branded layout (website colour theme + OrbitaHR logo).

const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]!);

type DemoRequestMail = {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone?: string | null;
  companySize?: string | null;
  message?: string | null;
};

export function getSimpleSmtpTestTemplate(): { subject: string; text: string; html?: undefined } {
  return {
    subject: 'OrbitaHR simple email test',
    text: 'This is a simple test email from OrbitaHR. Your SMTP connection is working.',
  };
}

export function getSmtpTestTemplate(settings: SmtpSettings): { subject: string; html: string; text: string } {
  const spec: EmailSpec = {
    pill: { label: 'Mail server test', tone: 'success' },
    title: 'Connection verified',
    paragraphs: ['Your platform mail server is connected and ready to send notifications, credentials and marketing campaigns.'],
    details: [
      { label: 'Server host', value: esc(settings.smtpHost || 'localhost') },
      { label: 'Port / security', value: `${esc(settings.smtpPort)} (${settings.smtpSecure ? 'SSL/TLS' : 'STARTTLS'})` },
      { label: 'Sender', value: `${esc(settings.fromName)} &lt;${esc(settings.fromEmail)}&gt;` },
      { label: 'Sent at', value: esc(new Date().toUTCString()) },
    ],
  };
  return { subject: 'OrbitaHR mail server test — connection verified', html: renderBrandedEmail(spec), text: renderBrandedEmailText(spec) };
}

export function getDemoConfirmationTemplate(demo: DemoRequestMail): { subject: string; html: string; text: string } {
  const theme = EMAIL_THEME;
  const details: EmailDetail[] = [
    { label: 'Reference', value: esc(demo.id), mono: true },
    { label: 'Company', value: esc(demo.companyName) },
    { label: 'Contact email', value: esc(demo.email) },
  ];
  if (demo.phone) details.push({ label: 'Phone', value: esc(demo.phone) });
  if (demo.companySize) details.push({ label: 'Team size', value: `${esc(demo.companySize)} employees` });
  if (demo.message) details.push({ label: 'Notes', value: esc(demo.message) });
  const spec: EmailSpec = {
    pill: { label: 'Demo request', tone: 'brand' },
    title: `Thanks, ${esc(demo.contactName)} — we’ve got your request`,
    paragraphs: [`Thank you for your interest in OrbitaHR! We have received your walkthrough request for <strong>${esc(demo.companyName)}</strong>.`],
    callout: { tone: 'brand', html: '<strong>What happens next:</strong> our team will contact you within one business day to schedule a personalised walkthrough.' },
    details,
    note: `Urgent question? Reply to this email or write to <a href="mailto:${SUPPORT_EMAIL}" style="color:${theme.primary}">${SUPPORT_EMAIL}</a>.`,
  };
  return { subject: 'Your OrbitaHR walkthrough request — we’ll be in touch soon', html: renderBrandedEmail(spec), text: renderBrandedEmailText(spec) };
}

export function getDemoAdminAlertTemplate(demo: DemoRequestMail): { subject: string; html: string; text: string } {
  const adminUrl = `${(process.env['PLATFORM_WEB_URL'] || 'https://orbitahr.app').replace(/\/+$/, '')}/demo-requests`;
  const spec: EmailSpec = {
    pill: { label: 'Internal', tone: 'neutral' },
    title: 'New demo request received',
    paragraphs: ['A prospect submitted a demo request on the marketing site.'],
    details: [
      { label: 'Company', value: esc(demo.companyName) },
      { label: 'Contact', value: esc(demo.contactName) },
      { label: 'Email', value: `<a href="mailto:${esc(demo.email)}" style="color:${EMAIL_THEME.primary}">${esc(demo.email)}</a>` },
      { label: 'Phone', value: esc(demo.phone || 'N/A') },
      { label: 'Team size', value: esc(demo.companySize || 'N/A') },
      { label: 'Message', value: esc(demo.message || 'No additional note') },
    ],
    cta: { label: 'Open in Admin Hub', href: esc(adminUrl) },
  };
  return { subject: `[New demo request] ${demo.companyName} (${demo.contactName})`, html: renderBrandedEmail(spec), text: renderBrandedEmailText(spec) };
}

export function getTenantCredentialsTemplate(data: {
  tenantName: string;
  slug: string;
  adminEmail: string;
  tempPassword: string;
  plan: string;
  features?: string[];
  loginUrl?: string;
}): { subject: string; html: string; text: string } {
  const loginUrl = esc(data.loginUrl || `https://${data.slug}.orbitahr.app/login`);
  const tenantName = esc(data.tenantName);
  const spec: EmailSpec = {
    pill: { label: 'Workspace ready', tone: 'brand' },
    title: `Welcome to ${tenantName}`,
    paragraphs: [`Your OrbitaHR workspace is ready. Use the sign-in details below to access <strong>${tenantName}</strong>.`],
    details: [
      { label: 'Workspace', value: `${tenantName} (${esc(data.slug)})` },
      { label: 'Workspace URL', value: `<a href="${loginUrl}" style="color:${EMAIL_THEME.primary}">${loginUrl}</a>` },
      { label: 'Admin email', value: esc(data.adminEmail) },
      { label: 'Temporary password', value: esc(data.tempPassword), mono: true },
      { label: 'Plan', value: esc(data.plan) },
    ],
    cta: { label: `Sign in to ${tenantName}`, href: loginUrl, fallbackLink: true },
    callout: { tone: 'warning', html: '<strong>Keep your account secure.</strong> This is a temporary password. Sign in and change it as soon as possible. If you did not expect this email, contact your OrbitaHR administrator.' },
    footer: `Sent by OrbitaHR for the <strong>${tenantName}</strong> workspace.<br />Need help? <a href="mailto:${SUPPORT_EMAIL}" style="color:${EMAIL_THEME.primary}">${SUPPORT_EMAIL}</a>`,
  };
  return { subject: `Welcome to OrbitaHR — Access credentials for ${data.tenantName}`, html: renderBrandedEmail(spec), text: renderBrandedEmailText(spec) };
}

export function getContactAcknowledgementTemplate(firstName: string): { subject: string; html: string; text: string } {
  const spec: EmailSpec = {
    title: `Thanks, ${esc(firstName)}!`,
    paragraphs: ['We’ve received your message and will get back to you within one business day.', '— The OrbitaHR team'],
  };
  return { subject: 'We received your message', html: renderBrandedEmail(spec), text: renderBrandedEmailText(spec) };
}

export function getContactAdminAlertTemplate(contact: { contactName: string; email: string; company?: string | null; subject: string; message: string }): { subject: string; html: string; text: string } {
  const details: EmailDetail[] = [
    { label: 'Name', value: esc(contact.contactName) },
    { label: 'Email', value: `<a href="mailto:${esc(contact.email)}" style="color:${EMAIL_THEME.primary}">${esc(contact.email)}</a>` },
  ];
  if (contact.company) details.push({ label: 'Company', value: esc(contact.company) });
  details.push({ label: 'Subject', value: esc(contact.subject) }, { label: 'Message', value: esc(contact.message).replace(/\r?\n/g, '<br />') });
  const spec: EmailSpec = { pill: { label: 'Internal', tone: 'neutral' }, title: 'New contact form submission', paragraphs: [], details };
  return { subject: `Contact form: ${contact.subject.replace(/[\r\n]+/g, ' ')}`, html: renderBrandedEmail(spec), text: renderBrandedEmailText(spec) };
}
