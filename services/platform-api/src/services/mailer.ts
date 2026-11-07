import nodemailer from 'nodemailer';
import { masterPrisma } from '../index';
import { Resend } from 'resend';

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
  if (settings.smtpHost && settings.smtpUser && settings.smtpPass) {
    return nodemailer.createTransport({
      host: settings.smtpHost,
      port: settings.smtpPort || 587,
      secure: settings.smtpSecure || settings.smtpPort === 465,
      auth: {
        user: settings.smtpUser,
        pass: settings.smtpPass,
      },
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
export async function sendPlatformMail(options: SendMailOptions): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const settings = await getPlatformSettings();
  const from = `"${settings.fromName || 'OrbitaHR'}" <${settings.fromEmail || 'noreply@orbitahr.app'}>`;
  const smtpConfigured = Boolean(settings.smtpHost && settings.smtpUser && settings.smtpPass);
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
  if (options.type === 'TEMPLATE' && !smtpConfigured && !resendConfigured) {
    const error = 'Configure a mail provider before sending email templates';
    await masterPrisma.mailLog.create({
      data: { to: options.to, subject: options.subject, emailType: options.type, status: 'FAILED', error, metadata: logMetadata as any },
    });
    return { success: false, error };
  }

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
      });

      if (data.error) throw new Error(data.error.message || 'Resend rejected the email');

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
      if (options.type === 'TEMPLATE' && !smtpConfigured) {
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
    });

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
    return { success: false, error: safeError(err) };
  }
}

// ── Test Connection Diagnostics ─────────────────────────────────────────────
export async function testSmtpConnection(
  settings: SmtpSettings,
  recipientEmail: string,
): Promise<{ success: boolean; logs: string[]; error?: string }> {
  const logs: string[] = [];
  logs.push(`[${new Date().toISOString()}] Initializing test handshake for host: ${settings.smtpHost || '(mock/stream)'}:${settings.smtpPort}`);

  try {
    const transporter = createTransporter(settings);
    
    if (settings.smtpHost && settings.smtpUser) {
      logs.push(`[${new Date().toISOString()}] Verifying SMTP socket authentication with username: ${settings.smtpUser}`);
      await transporter.verify();
      logs.push(`[${new Date().toISOString()}] Socket handshake and credentials verified successfully.`);
    } else {
      logs.push(`[${new Date().toISOString()}] Using stream/mock transporter for verification.`);
    }

    const testHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #0f172a; margin: 0 0 8px;">OrbitaHR SMTP Diagnostics</h2>
          <p style="color: #64748b; font-size: 14px; margin: 0;">Test verification transmission</p>
        </div>
        <div style="background: #f8fafc; border-radius: 8px; padding: 20px; border: 1px solid #e2e8f0; margin-bottom: 24px;">
          <p style="color: #10b981; font-weight: 600; font-size: 15px; margin: 0 0 12px;">✓ Connection Successful</p>
          <p style="color: #475569; font-size: 13px; line-height: 1.5; margin: 0;">Your platform mail server configuration is active, connected, and ready to dispatch automated notifications, credentials, and marketing campaigns.</p>
        </div>
        <table style="width: 100%; font-size: 12px; color: #64748b; border-collapse: collapse;">
          <tr><td style="padding: 6px 0; font-weight: 600;">Server Host:</td><td>${settings.smtpHost || 'localhost'}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: 600;">Port / Security:</td><td>${settings.smtpPort} (${settings.smtpSecure ? 'SSL/TLS' : 'STARTTLS'})</td></tr>
          <tr><td style="padding: 6px 0; font-weight: 600;">Sender Identity:</td><td>${settings.fromName} &lt;${settings.fromEmail}&gt;</td></tr>
          <tr><td style="padding: 6px 0; font-weight: 600;">Dispatched At:</td><td>${new Date().toUTCString()}</td></tr>
        </table>
      </div>
    `;

    logs.push(`[${new Date().toISOString()}] Dispatching test email payload to ${recipientEmail}`);
    const from = `"${settings.fromName || 'OrbitaHR'}" <${settings.fromEmail || 'noreply@orbitahr.app'}>`;
    await transporter.sendMail({
      from,
      to: recipientEmail,
      subject: 'OrbitaHR Mail Server Test — Connection Verified',
      html: testHtml,
      text: 'OrbitaHR Mail Server Test: Connection Verified. Your mail configuration is active and working.',
    });

    logs.push(`[${new Date().toISOString()}] Test message delivered successfully to ${recipientEmail}`);

    await masterPrisma.mailLog.create({
      data: {
        to: recipientEmail,
        subject: 'OrbitaHR Mail Server Test — Connection Verified',
        emailType: 'TEST',
        status: 'SENT',
        metadata: {
          host: settings.smtpHost,
          port: settings.smtpPort,
          previewHtml: testHtml,
          previewText: 'OrbitaHR Mail Server Test: Connection Verified. Your mail configuration is active and working.',
        },
      },
    });

    return { success: true, logs };
  } catch (err: any) {
    const errorMsg = err?.message || String(err);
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

export function getDemoConfirmationTemplate(demo: {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone?: string | null;
  companySize?: string | null;
  message?: string | null;
}): { subject: string; html: string; text: string } {
  const subject = `Your OrbitaHR Walkthrough Request — We'll be in touch soon`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 32px; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; color: #1e293b;">
      <div style="text-align: center; margin-bottom: 28px;">
        <h1 style="color: #4338ca; font-size: 24px; margin: 0 0 8px; font-weight: 700;">OrbitaHR</h1>
        <p style="color: #64748b; font-size: 15px; margin: 0;">Modern Human Resource Management</p>
      </div>

      <p style="font-size: 16px; line-height: 1.6; margin-bottom: 16px;">Hello <strong>${demo.contactName}</strong>,</p>
      <p style="font-size: 14px; line-height: 1.6; color: #334155; margin-bottom: 24px;">
        Thank you for your interest in OrbitaHR! We have received your demonstration request for <strong>${demo.companyName}</strong>.
      </p>

      <div style="background: #eef2ff; border-left: 4px solid #4f46e5; border-radius: 6px; padding: 16px 20px; margin-bottom: 28px;">
        <p style="margin: 0; color: #312e81; font-weight: 600; font-size: 14px;">
          Our admin & support team will contact you soon (within one business day) to coordinate your personalized platform walkthrough.
        </p>
      </div>

      <h3 style="font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; margin-bottom: 12px;">Inquiry Overview</h3>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
        <table style="width: 100%; font-size: 13px; color: #475569; border-collapse: collapse;">
          <tr><td style="padding: 6px 0; font-weight: 600; width: 140px;">Reference ID:</td><td style="font-family: monospace; color: #6366f1;">${demo.id}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: 600;">Company:</td><td>${demo.companyName}</td></tr>
          <tr><td style="padding: 6px 0; font-weight: 600;">Contact Email:</td><td>${demo.email}</td></tr>
          ${demo.phone ? `<tr><td style="padding: 6px 0; font-weight: 600;">Phone:</td><td>${demo.phone}</td></tr>` : ''}
          ${demo.companySize ? `<tr><td style="padding: 6px 0; font-weight: 600;">Organization Size:</td><td>${demo.companySize} employees</td></tr>` : ''}
          ${demo.message ? `<tr><td style="padding: 6px 0; font-weight: 600; vertical-align: top;">Notes / Needs:</td><td>${demo.message}</td></tr>` : ''}
        </table>
      </div>

      <p style="font-size: 13px; color: #64748b; line-height: 1.5; margin-bottom: 0;">
        If you have urgent questions, reply directly to this email or reach us at <a href="mailto:support@orbitahr.app" style="color: #4f46e5; text-decoration: none;">support@orbitahr.app</a>.
      </p>
    </div>
  `;
  const text = `Hello ${demo.contactName},\n\nThank you for requesting an OrbitaHR walkthrough for ${demo.companyName}.\nOur admin and support team will contact you within one business day to coordinate your personalized platform demo.\n\nInquiry Reference: ${demo.id}\nCompany: ${demo.companyName}\nEmail: ${demo.email}\n`;
  return { subject, html, text };
}

export function getDemoAdminAlertTemplate(demo: {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone?: string | null;
  companySize?: string | null;
  message?: string | null;
}): { subject: string; html: string; text: string } {
  const subject = `[New Demo Request] ${demo.companyName} (${demo.contactName})`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #0f172a; margin-top: 0;">New Demo Request Received</h2>
      <p style="color: #475569; font-size: 14px;">A prospective client submitted a demo request on the marketing portal.</p>
      
      <table style="width: 100%; font-size: 13px; border-collapse: collapse; margin: 20px 0;">
        <tr><td style="padding: 6px 0; font-weight: 600; width: 140px;">Company:</td><td>${demo.companyName}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: 600;">Contact Name:</td><td>${demo.contactName}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: 600;">Email:</td><td><a href="mailto:${demo.email}">${demo.email}</a></td></tr>
        <tr><td style="padding: 6px 0; font-weight: 600;">Phone:</td><td>${demo.phone || 'N/A'}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: 600;">Company Size:</td><td>${demo.companySize || 'N/A'}</td></tr>
        <tr><td style="padding: 6px 0; font-weight: 600;">Message:</td><td>${demo.message || 'No additional note'}</td></tr>
      </table>

      <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0;">
        <a href="${process.env['PLATFORM_WEB_URL'] || 'https://orbitahr.app'}/demo-requests" style="display: inline-block; background: #4f46e5; color: #ffffff; padding: 10px 18px; border-radius: 6px; text-decoration: none; font-size: 13px; font-weight: 600;">
          View in Admin Hub & Convert →
        </a>
      </div>
    </div>
  `;
  const text = `New Demo Request: ${demo.companyName}\nContact: ${demo.contactName} <${demo.email}>\nPhone: ${demo.phone || 'N/A'}\nSize: ${demo.companySize || 'N/A'}\nMessage: ${demo.message || 'None'}\n`;
  return { subject, html, text };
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
  const loginUrl = data.loginUrl || `https://${data.slug}.orbitahr.app/login`;
  const subject = `Welcome to OrbitaHR — Access Credentials for ${data.tenantName}`;
  const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]!);
  const tenantName = escapeHtml(data.tenantName);
  const slug = escapeHtml(data.slug);
  const adminEmail = escapeHtml(data.adminEmail);
  const tempPassword = escapeHtml(data.tempPassword);
  const safeLoginUrl = escapeHtml(loginUrl);
  const plan = escapeHtml(data.plan);
  const html = `
    <div style="margin:0;padding:32px 12px;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#040B32;">
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;margin:0 auto;background-color:#ffffff;border:1px solid #dbe4ea;border-radius:16px;overflow:hidden;">
        <tr><td style="padding:28px 32px;background-color:#040B32;text-align:center;">
          <div style="font-size:28px;line-height:1.2;font-weight:700;letter-spacing:-.5px;color:#ffffff;">Orbita<span style="color:#54c3d0;">HR</span></div>
          <div style="margin-top:7px;font-size:13px;line-height:1.5;color:#d7e4ed;">People operations, all in one place</div>
        </td></tr>
        <tr><td style="padding:32px 36px 12px;">
          <div style="display:inline-block;padding:6px 10px;border-radius:999px;background-color:#e6f5f6;color:#087889;font-size:12px;line-height:1.2;font-weight:700;">WORKSPACE READY</div>
          <h1 style="margin:14px 0 10px;font-size:25px;line-height:1.25;color:#040B32;">Welcome to ${tenantName}</h1>
          <p style="margin:0;color:#425466;font-size:15px;line-height:1.65;">Your OrbitaHR workspace is ready. Use the tenant-specific sign-in details below to access <strong>${tenantName}</strong>.</p>
        </td></tr>
        <tr><td style="padding:18px 36px 8px;">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border:1px solid #dbe4ea;border-radius:12px;background-color:#f8fbfc;">
            <tr><td style="padding:18px 20px 6px;color:#536678;font-size:12px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;">Your sign-in credentials</td></tr>
            <tr><td style="padding:10px 20px;border-top:1px solid #e4ebef;color:#536678;font-size:13px;">Tenant workspace</td></tr>
            <tr><td style="padding:0 20px 12px;color:#040B32;font-size:15px;font-weight:700;">${tenantName} <span style="color:#64748b;font-weight:400;">(${slug})</span></td></tr>
            <tr><td style="padding:10px 20px;border-top:1px solid #e4ebef;color:#536678;font-size:13px;">Workspace URL</td></tr>
            <tr><td style="padding:0 20px 12px;font-size:15px;font-weight:700;word-break:break-word;"><a href="${safeLoginUrl}" style="color:#087889;text-decoration:underline;">${safeLoginUrl}</a></td></tr>
            <tr><td style="padding:10px 20px;border-top:1px solid #e4ebef;color:#536678;font-size:13px;">Admin email</td></tr>
            <tr><td style="padding:0 20px 12px;color:#040B32;font-size:15px;font-weight:700;word-break:break-word;">${adminEmail}</td></tr>
            <tr><td style="padding:10px 20px;border-top:1px solid #e4ebef;color:#536678;font-size:13px;">Temporary password</td></tr>
            <tr><td style="padding:0 20px 18px;"><code style="display:inline-block;padding:9px 12px;border:1px solid #9bd3d9;border-radius:7px;background-color:#e6f5f6;color:#045c68;font-family:Consolas,monospace;font-size:16px;font-weight:700;line-height:1.4;word-break:break-all;">${tempPassword}</code></td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:20px 36px;text-align:center;">
          <a href="${safeLoginUrl}" style="display:inline-block;padding:14px 24px;border-radius:8px;background-color:#098A9E;color:#ffffff;font-size:15px;line-height:1.2;font-weight:700;text-decoration:none;">Sign in to ${tenantName}</a>
          <p style="margin:12px 0 0;color:#64748b;font-size:13px;line-height:1.5;">Plan: <strong style="color:#040B32;">${plan}</strong></p>
        </td></tr>
        <tr><td style="padding:18px 36px;background-color:#fff8e8;border-top:1px solid #f3e4bd;">
          <p style="margin:0;color:#674d19;font-size:13px;line-height:1.6;"><strong>Keep your account secure.</strong> This is a temporary password. Sign in and change it as soon as possible. If you did not expect this email, contact your OrbitaHR administrator.</p>
        </td></tr>
        <tr><td style="padding:20px 28px;text-align:center;color:#64748b;font-size:12px;line-height:1.6;">Sent by OrbitaHR for the <strong style="color:#040B32;">${tenantName}</strong> workspace.<br>Need help? <a href="mailto:support@orbitahr.app" style="color:#087889;">support@orbitahr.app</a></td></tr>
      </table>
    </div>
  `;
  const text = `Welcome to OrbitaHR, ${data.tenantName}.\n\nYour tenant workspace is ready.\n\nWorkspace: ${data.tenantName} (${data.slug})\nSign-in URL: ${loginUrl}\nAdmin email: ${data.adminEmail}\nTemporary password: ${data.tempPassword}\nPlan: ${data.plan}\n\nSign in and change this temporary password as soon as possible.\n\nOrbitaHR Support: support@orbitahr.app\n`;
  return { subject, html, text };
}
