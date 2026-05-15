import { Resend } from 'resend';
import { ensureResendSuccess } from '../lib/resend-result';
import { config } from '../config/server';

class EmailService {
  private resend: Resend | null = null;

  private getClient(): Resend {
    if (!this.resend) {
      if (!config.resendApiKey) {
        throw new Error('RESEND_API_KEY is not configured');
      }
      this.resend = new Resend(config.resendApiKey);
    }
    return this.resend;
  }

  private async send(to: string, subject: string, html: string): Promise<void> {
    try {
      const client = this.getClient();
      const result = await client.emails.send({ from: config.resendFromEmail, to, subject, html });
      ensureResendSuccess(result, '[emailService]');
    } catch (err) {
      console.error('[emailService] Failed to send email:', err);
      throw err;
    }
  }

  // ── Auth ──────────────────────────────────────────────────────────────────

  async sendPasswordReset(to: string, firstName: string, resetUrl: string): Promise<void> {
    await this.send(
      to,
      'Reset your WorkSyncPro password',
      `<p>Hi ${firstName},</p>
       <p>You requested a password reset. Click the link below to set a new password (valid for 1 hour):</p>
       <p><a href="${resetUrl}">${resetUrl}</a></p>
       <p>If you did not request this, please ignore this email.</p>`,
    );
  }

  async sendInvite(to: string, firstName: string, inviteUrl: string, expiryDays: number): Promise<void> {
    await this.send(
      to,
      'You have been invited to WorkSyncPro',
      `<p>Hi ${firstName},</p>
       <p>You have been invited to join your team on WorkSyncPro. Click the link below to set up your account (valid for ${expiryDays} days):</p>
       <p><a href="${inviteUrl}">${inviteUrl}</a></p>`,
    );
  }

  // ── Leave ─────────────────────────────────────────────────────────────────

  async sendLeaveApproved(to: string, firstName: string, leaveType: string, startDate: string, endDate: string): Promise<void> {
    await this.send(
      to,
      'Your leave request has been approved',
      `<p>Hi ${firstName},</p>
       <p>Your <strong>${leaveType}</strong> leave request from <strong>${startDate}</strong> to <strong>${endDate}</strong> has been <strong>approved</strong>.</p>`,
    );
  }

  async sendLeaveRejected(to: string, firstName: string, leaveType: string, startDate: string, endDate: string, reason?: string): Promise<void> {
    await this.send(
      to,
      'Your leave request has been rejected',
      `<p>Hi ${firstName},</p>
       <p>Your <strong>${leaveType}</strong> leave request from <strong>${startDate}</strong> to <strong>${endDate}</strong> has been <strong>rejected</strong>.</p>
       ${reason ? `<p>Reason: ${reason}</p>` : ''}`,
    );
  }

  // ── Payroll ───────────────────────────────────────────────────────────────

  async sendPayslipReady(to: string, firstName: string, month: number, year: number, netSalary: string, payslipUrl?: string): Promise<void> {
    const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'long' });
    await this.send(
      to,
      `Your payslip for ${monthName} ${year} is ready`,
      `<p>Hi ${firstName},</p>
       <p>Your payslip for <strong>${monthName} ${year}</strong> has been processed. Net salary: <strong>${netSalary}</strong>.</p>
       ${payslipUrl ? `<p><a href="${payslipUrl}">Download Payslip</a></p>` : ''}`,
    );
  }

  // ── Assets ────────────────────────────────────────────────────────────────

  async sendAssetAssigned(to: string, firstName: string, assetName: string, assetTag: string): Promise<void> {
    await this.send(
      to,
      'An asset has been assigned to you',
      `<p>Hi ${firstName},</p>
       <p>The asset <strong>${assetName}</strong> (Tag: <strong>${assetTag}</strong>) has been assigned to you. Please acknowledge receipt with your manager.</p>`,
    );
  }

  // ── Tasks ─────────────────────────────────────────────────────────────────

  async sendTaskAssigned(to: string, firstName: string, taskTitle: string, projectName: string, dueDate?: string): Promise<void> {
    await this.send(
      to,
      `You have been assigned a task: ${taskTitle}`,
      `<p>Hi ${firstName},</p>
       <p>You have been assigned the task <strong>${taskTitle}</strong> in project <strong>${projectName}</strong>.</p>
       ${dueDate ? `<p>Due date: <strong>${dueDate}</strong></p>` : ''}`,
    );
  }

  // ── Interviews ────────────────────────────────────────────────────────────

  async sendInterviewScheduled(
    to: string,
    candidateName: string,
    jobTitle: string,
    scheduledDate: string,
    scheduledTime: string,
    type: string,
    location?: string,
    meetingLink?: string,
  ): Promise<void> {
    await this.send(
      to,
      `Interview scheduled: ${jobTitle}`,
      `<p>Dear ${candidateName},</p>
       <p>Your <strong>${type}</strong> interview for the position of <strong>${jobTitle}</strong> has been scheduled.</p>
       <p><strong>Date:</strong> ${scheduledDate}<br><strong>Time:</strong> ${scheduledTime}</p>
       ${location ? `<p><strong>Location:</strong> ${location}</p>` : ''}
       ${meetingLink ? `<p><strong>Meeting Link:</strong> <a href="${meetingLink}">${meetingLink}</a></p>` : ''}`,
    );
  }
}

export const emailService = new EmailService();
