import { Resend } from 'resend';
import { ensureResendSuccess } from '../lib/resend-result';
import { config } from '../config/server';
import { logApiError, logWarn } from '../lib/logger';
import {
  renderAssetAssignedEmail,
  renderInterviewScheduledEmail,
  renderInviteEmail,
  renderProjectGuestInviteEmail,
  renderLeaveApprovedEmail,
  renderLeaveRejectedEmail,
  renderOfferLetterEmail,
  renderPasswordResetEmail,
  renderPayslipReadyEmail,
  renderProjectAddedEmail,
  renderTaskAssignedEmail,
  renderEmployeeWelcomeEmail,
} from '../email-templates';
import type { OfferLetterData } from '../email-templates';

class EmailService {
  private getClient(): Resend {
    return config.resendClient;
  }

  private async send(to: string, subject: string, html: string): Promise<void> {
    /** Initial try + three retries ≈ 2s, 4s, 8s between attempts (API-010). */
    const MAX_ATTEMPTS = 4;
    const RETRY_DELAY_MS = [2_000, 4_000, 8_000] as const;
    let lastError: unknown;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const client = this.getClient();
        const timeout = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Email send timed out after 10s')), 10_000),
        );
        const result = await Promise.race([
          client.emails.send({ from: config.resendFromEmail, to, subject, html }),
          timeout,
        ]);
        ensureResendSuccess(result, '[emailService]');
        return; // success
      } catch (err) {
        lastError = err;
        const isLastAttempt = attempt === MAX_ATTEMPTS;
        // Only retry on non-validation errors (avoid retrying bad email addresses)
        const isTransient = !(err instanceof Error && err.message.includes('validation'));
        if (!isLastAttempt && isTransient) {
          const delay = RETRY_DELAY_MS[attempt - 1] ?? 8_000;
          logWarn(undefined, 'emailService.sendRetry', {
            attempt,
            delayMs: delay,
            message: err instanceof Error ? err.message : String(err),
          });
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    logApiError(undefined, 'emailService.sendExhausted', lastError);
    throw lastError;
  }

  // ── Auth ──────────────────────────────────────────────────────────────────

  async sendPasswordReset(to: string, firstName: string, resetUrl: string): Promise<void> {
    const { subject, html } = renderPasswordResetEmail(firstName, resetUrl);
    await this.send(to, subject, html);
  }

  async sendInvite(to: string, firstName: string, inviteUrl: string, expiryDays: number): Promise<void> {
    const { subject, html } = renderInviteEmail(firstName, inviteUrl, expiryDays);
    await this.send(to, subject, html);
  }

  async sendProjectGuestInvite(to: string, projectName: string, inviteUrl: string, expiryDays: number): Promise<void> {
    const { subject, html } = renderProjectGuestInviteEmail(projectName, inviteUrl, expiryDays);
    await this.send(to, subject, html);
  }

  async sendEmployeeWelcome(
    to: string,
    firstName: string,
    email: string,
    password: string,
    loginUrl: string,
    companyName: string,
  ): Promise<void> {
    const { subject, html } = renderEmployeeWelcomeEmail(firstName, email, password, loginUrl, companyName);
    await this.send(to, subject, html);
  }

  // ── Leave ─────────────────────────────────────────────────────────────────

  async sendLeaveApproved(to: string, firstName: string, leaveType: string, startDate: string, endDate: string): Promise<void> {
    const { subject, html } = renderLeaveApprovedEmail(firstName, leaveType, startDate, endDate);
    await this.send(to, subject, html);
  }

  async sendLeaveRejected(to: string, firstName: string, leaveType: string, startDate: string, endDate: string, reason?: string): Promise<void> {
    const { subject, html } = renderLeaveRejectedEmail(firstName, leaveType, startDate, endDate, reason);
    await this.send(to, subject, html);
  }

  // ── Payroll ───────────────────────────────────────────────────────────────

  async sendPayslipReady(to: string, firstName: string, month: number, year: number, netSalary: string, payslipUrl?: string): Promise<void> {
    const { subject, html } = renderPayslipReadyEmail(firstName, month, year, netSalary, payslipUrl);
    await this.send(to, subject, html);
  }

  // ── Assets ────────────────────────────────────────────────────────────────

  async sendAssetAssigned(
    to: string,
    firstName: string,
    assetName: string,
    assetTag: string,
    portalUrl?: string,
  ): Promise<void> {
    const { subject, html } = renderAssetAssignedEmail(firstName, assetName, assetTag, portalUrl);
    await this.send(to, subject, html);
  }

  // ── Projects ──────────────────────────────────────────────────────────────

  async sendProjectAdded(to: string, firstName: string, projectName: string, role?: string): Promise<void> {
    const { subject, html } = renderProjectAddedEmail(firstName, projectName, role);
    await this.send(to, subject, html);
  }

  // ── Tasks ─────────────────────────────────────────────────────────────────

  async sendTaskAssigned(to: string, firstName: string, taskTitle: string, projectName: string, dueDate?: string): Promise<void> {
    const { subject, html } = renderTaskAssignedEmail(firstName, taskTitle, projectName, dueDate);
    await this.send(to, subject, html);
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
    const { subject, html } = renderInterviewScheduledEmail(
      candidateName,
      jobTitle,
      scheduledDate,
      scheduledTime,
      type,
      location,
      meetingLink,
    );
    await this.send(to, subject, html);
  }
  // ── Offer Letters ─────────────────────────────────────────────────────────

  async sendOfferLetter(to: string, data: OfferLetterData): Promise<void> {
    const { subject, html } = renderOfferLetterEmail(data);
    await this.send(to, subject, html);
  }
}

export const emailService = new EmailService();
