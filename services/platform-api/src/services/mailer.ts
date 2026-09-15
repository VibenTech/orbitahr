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
  type: 'DEMO_CONFIRMATION' | 'DEMO_ADMIN_ALERT' | 'TENANT_CREDENTIALS' | 'CAMPAIGN' | 'TEST';
  metadata?: Record<string, unknown>;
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

  // 1. Try Resend if configured via env
  const resendApiKey = process.env['RESEND_API_KEY'];
  if (resendApiKey && resendApiKey.startsWith('re_') && !settings.smtpHost) {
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

      await masterPrisma.mailLog.create({
        data: {
          to: options.to,
          subject: options.subject,
          emailType: options.type,
          status: 'SENT',
          metadata: { ...options.metadata, provider: 'resend', messageId: data.data?.id } as any,
        },
      });

      return { success: true, messageId: data.data?.id };
    } catch (err: any) {
      console.error('[mailer] Resend error:', err);
      await masterPrisma.mailLog.create({
        data: {
          to: options.to,
          subject: options.subject,
          emailType: options.type,
          status: 'FAILED',
          error: err?.message || String(err),
          metadata: options.metadata as any,
        },
      });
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
        metadata: { ...options.metadata, provider: settings.smtpHost ? 'smtp' : 'stream', messageId: info.messageId } as any,
      },
    });

    return { success: true, messageId: info.messageId };
  } catch (err: any) {
    console.error('[mailer] SMTP send error:', err);
    await masterPrisma.mailLog.create({
      data: {
        to: options.to,
        subject: options.subject,
        emailType: options.type,
        status: 'FAILED',
        error: err?.message || String(err),
        metadata: options.metadata as any,
      },
    });
    return { success: false, error: err?.message || 'Failed to dispatch email' };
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
        metadata: { host: settings.smtpHost, port: settings.smtpPort },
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
  tempPassword?: string;
  plan: string;
  features?: string[];
  loginUrl?: string;
}): { subject: string; html: string; text: string } {
  const loginUrl = data.loginUrl || `https://${data.slug}.orbitahr.app/login`;
  const subject = `Welcome to OrbitaHR — Access Credentials for ${data.tenantName}`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 36px; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; color: #1e293b;">
      <div style="text-align: center; margin-bottom: 28px;">
        <h1 style="color: #4338ca; font-size: 26px; margin: 0 0 6px; font-weight: 700;">OrbitaHR</h1>
        <p style="color: #64748b; font-size: 14px; margin: 0;">Enterprise Human Resource Management Platform</p>
      </div>

      <h2 style="font-size: 18px; color: #0f172a; margin-bottom: 12px;">Your Organization Workspace is Ready</h2>
      <p style="font-size: 14px; color: #475569; line-height: 1.6; margin-bottom: 24px;">
        An enterprise workspace for <strong>${data.tenantName}</strong> has been provisioned on the <strong>${data.plan}</strong> tier. Below are your administrative access credentials.
      </p>

      <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 20px; margin-bottom: 24px;">
        <table style="width: 100%; font-size: 14px; color: #334155; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0; font-weight: 600; width: 140px; color: #64748b;">Workspace URL:</td>
            <td><a href="${loginUrl}" style="color: #4f46e5; font-weight: 600; text-decoration: none;">${loginUrl}</a></td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: 600; color: #64748b;">Workspace Slug:</td>
            <td><code style="background: #e2e8f0; padding: 2px 8px; border-radius: 4px; font-weight: 600; font-family: monospace;">${data.slug}</code></td>
          </tr>
          <tr>
            <td style="padding: 8px 0; font-weight: 600; color: #64748b;">Admin Email:</td>
            <td style="font-weight: 600;">${data.adminEmail}</td>
          </tr>
          ${data.tempPassword ? `
          <tr>
            <td style="padding: 8px 0; font-weight: 600; color: #64748b;">Initial Password:</td>
            <td><code style="background: #fef08a; color: #854d0e; padding: 3px 8px; border-radius: 4px; font-weight: bold; font-family: monospace;">${data.tempPassword}</code></td>
          </tr>` : ''}
          <tr>
            <td style="padding: 8px 0; font-weight: 600; color: #64748b;">Plan Tier:</td>
            <td><span style="background: #dcfce7; color: #166534; padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: bold;">${data.plan}</span></td>
          </tr>
        </table>
      </div>

      <div style="text-align: center; margin: 32px 0;">
        <a href="${loginUrl}" style="display: inline-block; background: #4f46e5; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600; box-shadow: 0 4px 6px -1px rgba(79, 70, 229, 0.2);">
          Sign In to Your Workspace →
        </a>
      </div>

      <div style="background: #fffbeb; border: 1px solid #fef3c7; border-radius: 8px; padding: 14px 16px; margin-bottom: 24px;">
        <p style="margin: 0; color: #92400e; font-size: 12px; line-height: 1.5;">
          🔒 <strong>Security Guidance:</strong> We recommend updating your administrative password immediately after logging in by visiting <strong>Settings → Account & Security</strong>.
        </p>
      </div>

      <p style="font-size: 12px; color: #94a3b8; text-align: center; margin: 0;">
        OrbitaHR Support Team · Need assistance? Reach us at <a href="mailto:support@orbitahr.app" style="color: #6366f1;">support@orbitahr.app</a>
      </p>
    </div>
  `;
  const text = `Welcome to OrbitaHR!\n\nYour workspace for ${data.tenantName} is ready.\n\nLogin URL: ${loginUrl}\nWorkspace Slug: ${data.slug}\nAdmin Email: ${data.adminEmail}\n${data.tempPassword ? `Initial Password: ${data.tempPassword}\n` : ''}Plan: ${data.plan}\n\nPlease change your temporary password upon initial sign in.\n`;
  return { subject, html, text };
}
